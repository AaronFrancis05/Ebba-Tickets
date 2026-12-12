"use server"

import { redirect } from "next/navigation"
import { auth } from "@clerk/nextjs/server"

import { confirmOrderLater, normalizeEmail } from "@/lib/buyer"
import { mobileMoneyMaxUGX } from "@/lib/flutterwave"
import { formatUGX } from "@/lib/format"
import { normalizeUgPhone } from "@/lib/phone"
import { createPublicSupabaseClient, createSupabaseClient } from "@/utils/supabase"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/**
 * Places an order from the checkout page. On success it redirects to the buyer's
 * order page; otherwise returns { error, field? } for the form to show.
 */
export async function placeOrder(eventId, slug, items, buyerName, buyerPhone, buyerEmailInput) {
  const name = String(buyerName ?? "").trim()
  if (!name) return { error: "Enter your name as you'd like it on the tickets.", field: "name" }
  if (name.length > 100) return { error: "Keep your name under 100 characters.", field: "name" }
  const phone = normalizeUgPhone(buyerPhone)
  if (!phone) return { error: "Enter an MTN or Airtel number, like 0772 123 456.", field: "phone" }
  const email = normalizeEmail(buyerEmailInput)
  if (!email) return { error: "Enter your email, like name@gmail.com. We send your tickets there.", field: "email" }

  const clean = Array.isArray(items)
    ? items.filter((i) => UUID.test(i?.ticket_type_id ?? "") && Number.isInteger(i?.quantity) && i.quantity > 0 && i.quantity <= 10)
    : []
  if (typeof eventId !== "string" || !UUID.test(eventId) || clean.length === 0 || clean.length !== items.length) {
    return { error: "Your ticket choice didn't come through. Go back to the event and choose again." }
  }

  // One mobile money payment has a ceiling, so don't hold tickets the buyer can't pay for.
  try {
    const { data: types } = await createPublicSupabaseClient()
      .from("ticket_types")
      .select("id, price_ugx")
      .eq("event_id", eventId)
      .in("id", clean.map((i) => i.ticket_type_id))
    const price = new Map((types ?? []).map((t) => [t.id, t.price_ugx]))
    const total = clean.reduce((n, i) => n + (price.get(i.ticket_type_id) ?? 0) * i.quantity, 0)
    const max = mobileMoneyMaxUGX()
    if (total > max) {
      return { error: `One mobile money payment can be up to ${formatUGX(max)}. Go back and choose fewer tickets, then buy the rest in a second order.`, back: true }
    }
  } catch (error) {
    console.error("placeOrder price check failed", error)
  }

  let data
  try {
    // Signed-in organizers go through their own session, so test-mode payment can see them.
    // If the session can't be read, place the order as a member of the public.
    const userId = await auth().then((a) => a.userId, () => null)
    const supabase = userId ? createSupabaseClient() : createPublicSupabaseClient()
    const res = await supabase.rpc("create_order", {
      p_event_id: eventId,
      p_items: clean,
      p_buyer_name: name,
      p_buyer_phone: phone,
      p_buyer_email: email,
    })
    if (res.error) {
      console.error("create_order failed", res.error)
      return { error: "We couldn't place your order. Check your connection and try again." }
    }
    data = res.data
  } catch (error) {
    console.error("create_order failed", error)
    return { error: "We couldn't place your order. Check your connection and try again." }
  }

  switch (data?.error) {
    case undefined:
      break
    case "sold_out":
      return {
        error:
          data.left > 0
            ? `Only ${data.left} ${data.ticket_type} ${data.left === 1 ? "ticket is" : "tickets are"} left. Go back and choose fewer.`
            : `${data.ticket_type} just sold out. Go back and choose another ticket.`,
        back: true,
      }
    case "free_limit":
      return {
        error:
          data.left > 0
            ? `Each phone number can get up to 10 free tickets for this event. This number can get ${data.left} more.`
            : "This phone number already has the most free tickets allowed (10) for this event.",
        field: "phone",
      }
    case "payments_unavailable":
      return { error: "Paying online isn't open yet for this event. Free tickets are available now." }
    case "bad_email":
      return { error: "Enter your email, like name@gmail.com. We send your tickets there.", field: "email" }
    case "not_on_sale":
      return { error: "Tickets for this event aren't on sale any more.", back: true }
    default:
      return { error: "Your ticket choice didn't come through. Go back to the event and choose again.", back: true }
  }

  if (data.status === "paid") await confirmOrderLater(data.token)
  redirect(`/o/${data.token}`)
}
