import Foundation
import Security

private struct Sesion: Codable {
    let access_token: String
    let refresh_token: String
    let user: Usuario
}

private struct Usuario: Codable { let id: String }
private struct Perfil: Decodable { let moneda: String }

enum ErrorServicio: LocalizedError {
    case configuracion, respuesta, sesion
    var errorDescription: String? {
        switch self {
        case .configuracion: return "Configura Supabase en Config.local.xcconfig."
        case .respuesta: return "Supabase no pudo completar la solicitud. Revisa el código y la conexión."
        case .sesion: return "Inicia sesión de nuevo."
        }
    }
}

private enum Boveda {
    static let consulta: [String: Any] = [
        kSecClass as String: kSecClassGenericPassword,
        kSecAttrService as String: "CentavoWidgetsSesion",
        kSecAttrAccount as String: "sesion"
    ]

    static func leer() -> Data? {
        var q = consulta
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var resultado: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &resultado) == errSecSuccess else { return nil }
        return resultado as? Data
    }

    static func guardar(_ data: Data) throws {
        let atributos = [kSecValueData as String: data]
        let estado = SecItemUpdate(consulta as CFDictionary, atributos as CFDictionary)
        if estado == errSecItemNotFound {
            var nuevo = consulta
            nuevo[kSecValueData as String] = data
            nuevo[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
            guard SecItemAdd(nuevo as CFDictionary, nil) == errSecSuccess else { throw ErrorServicio.sesion }
        } else if estado != errSecSuccess {
            throw ErrorServicio.sesion
        }
    }

    static func borrar() { SecItemDelete(consulta as CFDictionary) }
}

actor ServicioCentavo {
    static let compartido = ServicioCentavo()

    private func solicitud(_ ruta: String, metodo: String = "GET",
                           parametros: [URLQueryItem] = [], cuerpo: [String: Any]? = nil,
                           token: String? = nil) async throws -> Data {
        guard let base = Bundle.main.object(forInfoDictionaryKey: "SupabaseURL") as? String,
              let clave = Bundle.main.object(forInfoDictionaryKey: "SupabaseAnonKey") as? String,
              let urlBase = URL(string: base), urlBase.scheme == "https",
              !clave.isEmpty, !clave.contains("$("),
              var componentes = URLComponents(url: urlBase.appendingPathComponent(ruta), resolvingAgainstBaseURL: false)
        else { throw ErrorServicio.configuracion }
        if !parametros.isEmpty { componentes.queryItems = parametros }
        guard let url = componentes.url else { throw ErrorServicio.configuracion }
        var req = URLRequest(url: url)
        req.httpMethod = metodo
        req.setValue(clave, forHTTPHeaderField: "apikey")
        if let token { req.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
        if let cuerpo {
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try JSONSerialization.data(withJSONObject: cuerpo)
        }
        let (data, respuesta) = try await URLSession.shared.data(for: req)
        guard let http = respuesta as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw ErrorServicio.respuesta
        }
        return data
    }

    func enviarCodigo(correo: String) async throws {
        _ = try await solicitud("auth/v1/otp", metodo: "POST",
                                cuerpo: ["email": correo, "create_user": false])
    }

    private func guardarSesion(_ data: Data) throws -> Sesion {
        let sesion = try JSONDecoder().decode(Sesion.self, from: data)
        try Boveda.guardar(JSONEncoder().encode(sesion))
        return sesion
    }

    func verificar(correo: String, codigo: String) async throws {
        let data = try await solicitud("auth/v1/verify", metodo: "POST",
                                       cuerpo: ["email": correo, "token": codigo, "type": "email"])
        _ = try guardarSesion(data)
    }

    func haySesion() -> Bool { Boveda.leer() != nil }

    func cerrarSesion() {
        Boveda.borrar()
        AlmacenCompartido.borrar()
    }

    private func filas<T: Decodable>(_ tabla: String, token: String,
                                      filtros: [URLQueryItem] = []) async throws -> [T] {
        var resultado: [T] = []
        while true {
            let parametros = filtros + [
                URLQueryItem(name: "select", value: "*"),
                URLQueryItem(name: "order", value: "id.asc"),
                URLQueryItem(name: "limit", value: "500"),
                URLQueryItem(name: "offset", value: String(resultado.count))
            ]
            let data = try await solicitud("rest/v1/" + tabla, parametros: parametros, token: token)
            let pagina = try JSONDecoder().decode([T].self, from: data)
            if pagina.isEmpty { return resultado }
            resultado.append(contentsOf: pagina)
        }
    }

    func sincronizar() async throws -> Resumen {
        guard let data = Boveda.leer(),
              let anterior = try? JSONDecoder().decode(Sesion.self, from: data) else { throw ErrorServicio.sesion }
        let renovada = try await solicitud("auth/v1/token", metodo: "POST",
            parametros: [URLQueryItem(name: "grant_type", value: "refresh_token")],
            cuerpo: ["refresh_token": anterior.refresh_token])
        let sesion = try guardarSesion(renovada)
        let fecha = DateFormatter()
        fecha.locale = Locale(identifier: "en_US_POSIX")
        fecha.dateFormat = "yyyy-MM"
        let periodo = fecha.string(from: Date())
        let siguiente = Calendar.current.date(byAdding: .month, value: 1, to: Date()) ?? Date()
        let periodoSiguiente = fecha.string(from: siguiente)
        let propios = [URLQueryItem(name: "borrado_en", value: "is.null")]
        async let perfiles: [Perfil] = filas("perfiles", token: sesion.access_token,
            filtros: [URLQueryItem(name: "id", value: "eq." + sesion.user.id)])
        async let movimientos: [MovimientoResumen] = filas("movimientos", token: sesion.access_token,
            filtros: propios + [
                URLQueryItem(name: "fecha", value: "gte." + periodo + "-01"),
                URLQueryItem(name: "fecha", value: "lt." + periodoSiguiente + "-01")
            ])
        async let presupuestos: [PresupuestoResumen] = filas("presupuestos", token: sesion.access_token,
            filtros: propios + [URLQueryItem(name: "periodo", value: "eq." + periodo)])
        let (p, m, b) = try await (perfiles, movimientos, presupuestos)
        guard let perfil = p.first else { throw ErrorServicio.respuesta }
        return Resumen.calcular(movimientos: m, presupuestos: b, moneda: perfil.moneda,
                                periodo: periodo, ahora: Date())
    }
}
