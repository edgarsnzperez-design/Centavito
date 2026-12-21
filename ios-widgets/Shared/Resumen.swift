import Foundation

struct MovimientoResumen: Decodable {
    let fecha: String
    let tipo: String
    let monto: Double
    let categoria_id: String?
}

struct PresupuestoResumen: Decodable {
    let categoria_id: String
    let monto: Double
}

struct Resumen: Codable {
    var saldo: Double
    var gastos: Double
    var presupuesto: Double
    var gastoPresupuestado: Double
    var moneda: String
    var periodo: String
    var actualizado: Date

    var progreso: Double? {
        presupuesto > 0 ? gastoPresupuestado / presupuesto : nil
    }

    static func calcular(movimientos: [MovimientoResumen], presupuestos: [PresupuestoResumen],
                         moneda: String, periodo: String, ahora: Date) -> Resumen {
        let delMes = movimientos.filter { $0.fecha.hasPrefix(periodo + "-") }
        let ingresos = delMes.filter { $0.tipo == "ingreso" }.reduce(0) { $0 + $1.monto }
        let gastos = delMes.filter { $0.tipo == "gasto" }.reduce(0) { $0 + $1.monto }
        let categorias = Set(presupuestos.map { $0.categoria_id })
        let gastoPresupuestado = delMes.filter {
            $0.tipo == "gasto" && $0.categoria_id.map { categorias.contains($0) } == true
        }.reduce(0) { $0 + $1.monto }
        return Resumen(saldo: ingresos - gastos, gastos: gastos,
                       presupuesto: presupuestos.reduce(0) { $0 + $1.monto },
                       gastoPresupuestado: gastoPresupuestado, moneda: moneda,
                       periodo: periodo, actualizado: ahora)
    }

    func dinero(_ monto: Double) -> String {
        let simbolos = ["GTQ": "Q", "USD": "US$", "EUR": "€", "MXN": "MX$"]
        let numero = NumberFormatter()
        numero.locale = Locale(identifier: "es_GT")
        numero.numberStyle = .decimal
        numero.minimumFractionDigits = 2
        numero.maximumFractionDigits = 2
        let valor = numero.string(from: NSNumber(value: abs(monto))) ?? "—"
        return (monto < 0 ? "−" : "") + (simbolos[moneda] ?? moneda + " ") + valor
    }
}

enum AlmacenCompartido {
    static var defaults: UserDefaults? {
        guard let grupo = Bundle.main.object(forInfoDictionaryKey: "CentavoAppGroup") as? String,
              !grupo.isEmpty, !grupo.contains("$(") else { return nil }
        return UserDefaults(suiteName: grupo)
    }

    static var ocultar: Bool {
        get { defaults?.object(forKey: "ocultar") as? Bool ?? true }
        set { defaults?.set(newValue, forKey: "ocultar") }
    }

    static func leer() -> Resumen? {
        guard let data = defaults?.data(forKey: "resumen") else { return nil }
        return try? JSONDecoder().decode(Resumen.self, from: data)
    }

    static func guardar(_ resumen: Resumen) throws {
        guard let defaults else { throw ErrorAlmacen.grupoNoConfigurado }
        defaults.set(try JSONEncoder().encode(resumen), forKey: "resumen")
    }

    static func borrar() { defaults?.removeObject(forKey: "resumen") }
    enum ErrorAlmacen: Error { case grupoNoConfigurado }
}
