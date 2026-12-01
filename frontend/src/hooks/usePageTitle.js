import { useEffect } from 'react'

export default function usePageTitle(title) {
  useEffect(() => {
    document.title = `${title} | Expense Management Platform`
  }, [title])
}
