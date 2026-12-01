import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import * as featuresApi from '../api/features'
import { renderApp } from '../test/render'

const csv = () => new File(['Date,Description,Amount\n2026-11-03,STARBUCKS,-6.45\n'], 'bank.csv', { type: 'text/csv' })

async function uploadAndReview(user: UserEvent) {
  await user.upload(await screen.findByLabelText(/Choose a CSV file/), csv())
  return screen.findByRole('table')
}

describe('CSV import review', () => {
  it('announces what was found and lists every transaction', async () => {
    const { user } = renderApp('/import')
    const table = await uploadAndReview(user)

    expect(featuresApi.previewImport).toHaveBeenCalledWith(expect.objectContaining({ name: 'bank.csv' }))
    expect(screen.getByRole('status')).toHaveTextContent('3 transactions found, 1 skipped')
    expect(within(table).getAllByRole('row')).toHaveLength(4)
  })

  it('leaves possible duplicates unchecked', async () => {
    const { user } = renderApp('/import')
    await uploadAndReview(user)

    expect(screen.getByRole('checkbox', { name: 'Include Starbucks' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Include Groceries' })).not.toBeChecked()
    expect(screen.getByText('Possible duplicate')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Import 2 expenses ($41.44)' })).toBeEnabled()
  })

  it('imports only the checked rows with the categories picked on screen', async () => {
    const { user } = renderApp('/import')
    await uploadAndReview(user)

    await user.selectOptions(screen.getByRole('combobox', { name: 'Category for Amazon.Ca Order' }), 'Education')
    expect(screen.getByText('You chose')).toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'Include Starbucks' }))
    await user.click(screen.getByRole('button', { name: 'Import 1 expense ($34.99)' }))

    expect(featuresApi.commitImport).toHaveBeenCalledWith([
      { title: 'Amazon.Ca Order', amount: 34.99, date: '2026-11-04', category: 'Education', notes: 'Imported' },
    ])
    expect(await screen.findByRole('heading', { level: 1, name: 'Expenses' })).toBeInTheDocument()
  })

  it('can be reviewed with the keyboard', async () => {
    const { user } = renderApp('/import')
    await uploadAndReview(user)

    screen.getByRole('checkbox', { name: 'Select all' }).focus()
    await user.keyboard(' ')
    expect(screen.getByRole('checkbox', { name: 'Include Groceries' })).toBeChecked()
    await user.tab()
    expect(screen.getByRole('checkbox', { name: 'Include Starbucks' })).toHaveFocus()
    await user.tab()
    expect(screen.getByRole('combobox', { name: 'Category for Starbucks' })).toHaveFocus()
  })

  it('announces a file it cannot read', async () => {
    vi.mocked(featuresApi.previewImport).mockRejectedValue({ response: { data: { detail: "Couldn't read the dates in this file." } } })
    const { user } = renderApp('/import')
    await user.upload(await screen.findByLabelText(/Choose a CSV file/), csv())

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't read the dates in this file.")
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })
})
