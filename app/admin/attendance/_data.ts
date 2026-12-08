export type AttendanceStatus =
  | "present"
  | "late"
  | "absent"
  | "checked-out"
  | "incomplete"

export type GpsState = "match" | "outside" | "none"

export type AttendanceRecord = {
  id: string
  name: string
  staffId: string
  initials: string
  avatar: "green" | "gray" | "mint" | "photo"
  photo?: string
  department: string
  location: string
  date: string
  checkIn: string | null
  checkOut: string | null
  status: AttendanceStatus
  gps: GpsState
  gpsDistanceM?: number
}

/** Date filters on the attendance list, turned into start/end dates by its hook. */
export const dateRanges = [
  "Last 7 Days",
  "Today",
  "Last 30 Days",
  "This Month",
] as const
