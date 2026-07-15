export interface Vec2 {
  x: number
  y: number
}

export interface Anchor extends Vec2 {
  semantic: string
}

export interface Rect extends Vec2 {
  width: number
  height: number
}

export interface Size {
  width: number
  height: number
}
