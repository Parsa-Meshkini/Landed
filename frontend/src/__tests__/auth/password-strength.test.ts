import { describe, expect, it } from 'vitest'
import { isWeakPassword } from '@/components/auth/validation'

// Same cases as backend/tests/unit/test_password_policy.py: the two implementations must agree (#62).
const who = { email: 'aisha.rahimi@yorku.ca', name: 'Aisha Rahimi' }

describe('isWeakPassword', () => {
  it.each([
    '12345678', '87654321', '90123456', 'abcdefgh', 'hgfedcba', 'qwertyui', 'asdfghjkl', 'azertyui',
    'aaaaaaaa', 'abababab', '11112222', 'password', 'PASSWORD', 'Password123!', 'p@ssw0rd',
    'P4ssw0rd!', 'motdepasse', 'contraseña', 'iloveyou', 'Summer2024!', 'letmein!!', 'landed2026',
    'aisha2024', 'Rahimi!!1', 'aisharahimi', 'abc12345',
  ])('refuses %s', (password) => {
    expect(isWeakPassword(password, who)).toBe(true)
  })

  it.each([
    'correct-horse', 'correct-horse-1', 's3cure-pass!', 'admin-demo-password', 'Tr0ub4dor&3x',
    'maple syrup on toast', 'blue-kettle-42', 'ma belle étoile', 'رمز عبور قوی من', '我的密码很长很安全',
  ])('accepts %s', (password) => {
    expect(isWeakPassword(password, who)).toBe(false)
  })
})
