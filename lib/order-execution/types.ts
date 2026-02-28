export interface OrderItem {
  name: string
  quantity: number
  customizations?: string
}

export interface OrderPayload {
  platform: string // e.g. "doordash", "ubereats", "grubhub"
  restaurant_name: string
  restaurant_url?: string // optional deep link to restaurant page
  items: OrderItem[]
  estimated_price: number
  estimated_delivery_time: number // minutes
  delivery_address: string
  payment_method?: string // e.g. "saved_card", "apple_pay" — optional
}

export type OrderStatus = "success" | "failed" | "pending"

export interface OrderResult {
  status: OrderStatus
  order_id?: string
  confirmed_total?: number
  estimated_delivery_minutes?: number
  confirmation_message?: string
  error?: string
}
