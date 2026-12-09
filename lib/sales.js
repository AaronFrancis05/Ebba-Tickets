// Sales figures for the organizer's event page, worked out from the event's orders.
// Test-mode orders take real seats, so they count as sold, but never as revenue.

/** paid | test | free | waiting | expired | cancelled */
export function orderState(order, now) {
  if (order.status === "cancelled") return "cancelled"
  if (order.status === "paid") return order.payment_provider === "test" ? "test" : order.total_ugx === 0 ? "free" : "paid"
  return new Date(order.expires_at).getTime() > now ? "waiting" : "expired"
}

/** Totals across all orders, and per ticket type. */
export function summarizeSales(orders, now) {
  const byType = {} // id -> { held, revenue }
  const type = (id) => (byType[id] ??= { held: 0, revenue: 0 })
  let held = 0
  let waitingOrders = 0
  let testTickets = 0
  let testRevenue = 0
  for (const o of orders) {
    const state = orderState(o, now)
    for (const i of o.order_items ?? []) {
      if (state === "waiting") {
        type(i.ticket_type_id).held += i.quantity
        held += i.quantity
      } else if (state === "paid") {
        type(i.ticket_type_id).revenue += i.quantity * i.unit_price_ugx
      } else if (state === "test") {
        testTickets += i.quantity
        testRevenue += i.quantity * i.unit_price_ugx
      }
    }
    if (state === "waiting") waitingOrders += 1
  }
  return { byType, held, waitingOrders, testTickets, testRevenue }
}
