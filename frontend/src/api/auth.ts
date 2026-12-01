import client from './client'
import type { Token, User } from './types'

export const login = async (email: string, password: string): Promise<Token> => {
  const form = new URLSearchParams()
  form.append('username', email)
  form.append('password', password)
  const res = await client.post<Token>('/auth/login', form, {
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  })
  localStorage.setItem('token', res.data.access_token)
  return res.data
}

export const register = async (name: string, email: string, password: string): Promise<User> => {
  const res = await client.post<User>('/auth/register', { name, email, password })
  return res.data
}

export const getMe = (): Promise<User> => client.get<User>('/auth/me').then(r => r.data)

export const logout = (): void => localStorage.removeItem('token')
