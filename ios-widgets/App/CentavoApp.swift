import SwiftUI
import WidgetKit

@main
struct CentavoApp: App {
    var body: some Scene {
        WindowGroup { PantallaCentavo() }
    }
}

struct PantallaCentavo: View {
    @Environment(\.scenePhase) private var fase
    @State private var correo = ""
    @State private var codigo = ""
    @State private var enviado = false
    @State private var conectado = false
    @State private var ocupado = false
    @State private var mensaje = ""
    @State private var ocultar = AlmacenCompartido.ocultar
    @State private var resumen = AlmacenCompartido.leer()
    private let servicio = ServicioCentavo.compartido

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Text("Centavo").font(.largeTitle.bold())
                    Text("Widgets para tu pantalla de inicio y bloqueo.")
                        .foregroundStyle(.secondary)
                }
                if conectado {
                    Section("Sincronización") {
                        if let resumen {
                            Text("Última actualización")
                            Text(resumen.actualizado, style: .relative).foregroundStyle(.secondary)
                        }
                        Button("Actualizar widgets") { ejecutar { try await actualizar() } }
                        Toggle("Ocultar montos en widgets", isOn: $ocultar)
                            .onChange(of: ocultar) { _, valor in
                                AlmacenCompartido.ocultar = valor
                                WidgetCenter.shared.reloadAllTimelines()
                            }
                        Button("Cerrar sesión", role: .destructive) {
                            ejecutar {
                                await servicio.cerrarSesion()
                                conectado = false
                                enviado = false
                                resumen = nil
                                codigo = ""
                                ocultar = true
                                AlmacenCompartido.ocultar = true
                                WidgetCenter.shared.reloadAllTimelines()
                            }
                        }
                    }
                    Section("Añadir un widget") {
                        Text("Mantén pulsada la pantalla de inicio, toca Editar y luego Añadir widget. Busca Centavo.")
                    }
                } else {
                    Section("Conectar con Centavo") {
                        TextField("Correo de tu cuenta", text: $correo)
                            .textContentType(.emailAddress)
                            .keyboardType(.emailAddress)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .disabled(enviado)
                        if enviado {
                            TextField("Código de 6 dígitos", text: $codigo)
                                .textContentType(.oneTimeCode)
                                .keyboardType(.numberPad)
                            Button("Verificar código") {
                                ejecutar {
                                    try await servicio.verificar(correo: correo.trimmingCharacters(in: .whitespacesAndNewlines), codigo: codigo)
                                    conectado = true
                                    try await actualizar()
                                }
                            }.disabled(codigo.count != 6)
                            Button("Cambiar correo") { enviado = false; codigo = "" }
                        } else {
                            Button("Enviar código") {
                                ejecutar {
                                    try await servicio.enviarCodigo(correo: correo.trimmingCharacters(in: .whitespacesAndNewlines))
                                    enviado = true
                                }
                            }.disabled(!correo.contains("@"))
                        }
                    }
                }
                if ocupado { ProgressView() }
                if !mensaje.isEmpty { Section { Text(mensaje) } }
            }
            .disabled(ocupado)
            .navigationTitle("Widgets")
            .task {
                conectado = await servicio.haySesion()
                if conectado { ejecutar { try await actualizar() } }
            }
            .onChange(of: fase) { _, nueva in
                if nueva == .active && conectado && !ocupado { ejecutar { try await actualizar() } }
            }
        }
    }

    private func actualizar() async throws {
        let nuevo = try await servicio.sincronizar()
        try AlmacenCompartido.guardar(nuevo)
        resumen = nuevo
        WidgetCenter.shared.reloadAllTimelines()
        mensaje = "Widgets actualizados."
    }

    private func ejecutar(_ accion: @escaping @MainActor () async throws -> Void) {
        guard !ocupado else { return }
        ocupado = true
        mensaje = ""
        Task { @MainActor in
            defer { ocupado = false }
            do { try await accion() }
            catch { mensaje = error.localizedDescription }
        }
    }
}
