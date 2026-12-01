import { screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import * as authApi from '../api/auth'
import { renderApp } from '../test/render'

describe('login', () => {
  it('signs in with the labelled fields and lands on the dashboard', async () => {
    const { user } = renderApp('/login', { loggedIn: false })

    await user.type(await screen.findByLabelText('Email'), 'aryan@example.com')
    await user.type(screen.getByLabelText('Password'), 'secret123')
    await user.click(screen.getByRole('button', { name: 'Sign In' }))

    expect(authApi.login).toHaveBeenCalledWith('aryan@example.com', 'secret123')
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })

  it('can be completed with the keyboard alone', async () => {
    const { user } = renderApp('/login', { loggedIn: false })
    await screen.findByLabelText('Email')

    await user.tab()
    expect(screen.getByLabelText('Email')).toHaveFocus()
    await user.keyboard('aryan@example.com')
    await user.tab()
    await user.keyboard('secret123{Enter}')

    expect(authApi.login).toHaveBeenCalledWith('aryan@example.com', 'secret123')
  })

  it('announces a failed login', async () => {
    vi.mocked(authApi.login).mockRejectedValue({ response: { data: { detail: 'Invalid credentials' } } })
    const { user } = renderApp('/login', { loggedIn: false })

    await user.type(await screen.findByLabelText('Email'), 'aryan@example.com')
    await user.type(screen.getByLabelText('Password'), 'wrong')
    await user.click(screen.getByRole('button', { name: 'Sign In' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials')
  })

  it('sends signed-out users from a private page to sign in', async () => {
    renderApp('/budgets', { loggedIn: false })
    expect(await screen.findByRole('heading', { name: 'Expense Management Platform' })).toBeInTheDocument()
    expect(document.title).toBe('Sign in | Expense Management Platform')
  })

  it('fills in browser autofill hints', async () => {
    renderApp('/login', { loggedIn: false })
    expect(await screen.findByLabelText('Email')).toHaveAttribute('autocomplete', 'email')
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'current-password')
  })
})
