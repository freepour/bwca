// Simple authentication: a fixed list of friends and one shared password,
// both set per trip (see lib/trip.ts).
import { getTripPassword, getTripUserNames } from '@/lib/trip'

export interface User {
  id: string
  username: string
  displayName: string
}

export function getUsers(): User[] {
  return getTripUserNames().map((displayName, index) => ({
    id: String(index + 1),
    username: displayName.toLowerCase().replace(/\s+/g, ''),
    displayName,
  }))
}

export function authenticateUser(username: string, password: string): User | null {
  if (password !== getTripPassword()) {
    return null
  }
  return getUserByUsername(username)
}

export function getUserById(id: string): User | null {
  return getUsers().find(u => u.id === id) || null
}

export function getUserByUsername(username: string): User | null {
  const wanted = username.trim().toLowerCase()
  return getUsers().find(u => u.username === wanted) || null
}
