export interface OrderResult {
  status: "success" | "failed"
  order_id?: string
  confirmed_total?: number
  estimated_delivery_minutes?: number
  confirmation_message?: string
  error?: string
}
