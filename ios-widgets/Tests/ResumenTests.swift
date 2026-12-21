import XCTest
@testable import Centavo

final class ResumenTests: XCTestCase {
    func testResumenDelMesYPresupuesto() {
        let movimientos = [
            MovimientoResumen(fecha: "2026-12-01", tipo: "ingreso", monto: 5000, categoria_id: nil),
            MovimientoResumen(fecha: "2026-12-02", tipo: "gasto", monto: 1000, categoria_id: "comida"),
            MovimientoResumen(fecha: "2026-12-03", tipo: "gasto", monto: 250, categoria_id: nil),
            MovimientoResumen(fecha: "2026-11-30", tipo: "gasto", monto: 100, categoria_id: "comida")
        ]
        let resumen = Resumen.calcular(movimientos: movimientos,
            presupuestos: [PresupuestoResumen(categoria_id: "comida", monto: 2000)],
            moneda: "GTQ", periodo: "2026-12", ahora: Date())
        XCTAssertEqual(resumen.saldo, 3750)
        XCTAssertEqual(resumen.gastos, 1250)
        XCTAssertEqual(resumen.progreso, 0.5)
    }

    func testSinPresupuesto() {
        let resumen = Resumen.calcular(movimientos: [], presupuestos: [],
            moneda: "GTQ", periodo: "2026-12", ahora: Date())
        XCTAssertNil(resumen.progreso)
    }
}
