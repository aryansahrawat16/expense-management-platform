import 'vitest'
import type { AxeMatchers } from 'vitest-axe/matchers'

// vitest-axe 0.1 only declares its matcher for old Vitest versions
declare module 'vitest' {
  interface Assertion<T = any> extends AxeMatchers {}
  interface AsymmetricMatchersContaining extends AxeMatchers {}
}
