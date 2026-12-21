import SwiftUI
import WidgetKit

struct Entrada: TimelineEntry {
    let date: Date
    let resumen: Resumen?
    let ocultar: Bool

    static var ejemplo: Entrada {
        Entrada(date: Date(), resumen: Resumen(saldo: 3250, gastos: 1750,
            presupuesto: 2500, gastoPresupuestado: 1500, moneda: "GTQ",
            periodo: "2026-12", actualizado: Date()), ocultar: false)
    }
}

struct Proveedor: TimelineProvider {
    func placeholder(in context: Context) -> Entrada { .ejemplo }
    func getSnapshot(in context: Context, completion: @escaping (Entrada) -> Void) {
        completion(context.isPreview ? .ejemplo : actual())
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entrada>) -> Void) {
        let ahora = Date()
        completion(Timeline(entries: [actual()], policy: .after(ahora.addingTimeInterval(1800))))
    }
    private func actual() -> Entrada {
        let ahora = Date()
        let formato = DateFormatter()
        formato.locale = Locale(identifier: "en_US_POSIX")
        formato.dateFormat = "yyyy-MM"
        let guardado = AlmacenCompartido.leer()
        let vigente = guardado?.periodo == formato.string(from: ahora) ? guardado : nil
        return Entrada(date: ahora, resumen: vigente, ocultar: AlmacenCompartido.ocultar)
    }
}

struct VistaCentavo: View {
    @Environment(\.widgetFamily) private var familia
    let entrada: Entrada
    private let naranja = Color(red: 0.94, green: 0.62, blue: 0.39)
    private let fondo = Color(red: 0.16, green: 0.14, blue: 0.11)

    private func monto(_ valor: Double) -> String {
        guard let r = entrada.resumen else { return "—" }
        return entrada.ocultar ? "••••" : r.dinero(valor)
    }

    private var progreso: Double? {
        guard !entrada.ocultar else { return nil }
        return entrada.resumen?.progreso
    }

    var body: some View {
        Group {
            if let r = entrada.resumen {
                switch familia {
                case .accessoryInline:
                    Label("Saldo " + monto(r.saldo), systemImage: "banknote")
                case .accessoryCircular:
                    VStack(spacing: 2) {
                        Image(systemName: "chart.pie")
                        if let p = progreso {
                            Text("\(Int((p * 100).rounded()))%").font(.caption.bold())
                        } else {
                            Text("•••").font(.caption.bold())
                        }
                    }
                    .containerBackground(.fill.tertiary, for: .widget)
                case .accessoryRectangular:
                    VStack(alignment: .leading) {
                        Text("Centavo · Saldo").font(.caption)
                        Text(monto(r.saldo)).font(.headline)
                        Text("Gastos " + monto(r.gastos)).font(.caption)
                    }
                    .containerBackground(.clear, for: .widget)
                default:
                    principal(r)
                        .containerBackground(fondo, for: .widget)
                        .foregroundStyle(Color(red: 0.96, green: 0.92, blue: 0.85))
                }
            } else {
                VStack(alignment: .leading, spacing: 4) {
                    Image(systemName: "chart.pie")
                    Text("Centavo").font(.headline)
                    Text("Abre Centavo para sincronizar").font(.caption)
                }
                .containerBackground(.fill.tertiary, for: .widget)
            }
        }
        .privacySensitive()
    }

    @ViewBuilder private func principal(_ r: Resumen) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Label("Centavo", systemImage: "chart.pie.fill")
                    .font(.caption.bold()).foregroundStyle(naranja)
                Spacer(minLength: 0)
                if familia != .systemSmall {
                    Text(r.periodo).font(.caption2).foregroundStyle(.secondary)
                }
            }
            Text("Saldo del mes").font(.caption)
            Text(monto(r.saldo))
                .font(.system(familia == .systemSmall ? .title2 : .title, design: .rounded).bold())
                .lineLimit(1).minimumScaleFactor(0.5)
            if familia != .systemSmall {
                HStack {
                    Text("Gastos").font(.caption)
                    Spacer()
                    Text(monto(r.gastos)).font(.subheadline.bold()).minimumScaleFactor(0.6)
                }
                if familia == .systemLarge { Divider().overlay(naranja.opacity(0.4)) }
                if r.presupuesto > 0 {
                    Text("Presupuesto usado").font(.caption)
                    if let p = progreso {
                        ProgressView(value: min(max(p, 0), 1)).tint(naranja)
                        Text("\(Int((p * 100).rounded()))%").font(.caption.bold())
                    } else {
                        Text("••••").font(.caption)
                    }
                    if familia == .systemLarge {
                        Text(monto(r.gastoPresupuestado) + " de " + monto(r.presupuesto))
                            .font(.subheadline)
                    }
                }
            }
            if familia == .systemLarge {
                Spacer(minLength: 0)
                Text("Actualizado " + r.actualizado.formatted(date: .abbreviated, time: .shortened))
                    .font(.caption2).foregroundStyle(.secondary)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }
}

@main
struct CentavoWidgets: Widget {
    let kind = "CentavoResumen"
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Proveedor()) { entrada in
            VistaCentavo(entrada: entrada)
        }
        .configurationDisplayName("Resumen de Centavo")
        .description("Consulta tu saldo mensual, gastos y presupuesto.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge,
                            .accessoryInline, .accessoryCircular, .accessoryRectangular])
    }
}
