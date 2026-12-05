import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { TextField } from './TextField'

type PasswordFieldProps = Omit<React.ComponentProps<typeof TextField>, 'type' | 'endSlot'>

/** Password input with a real show/hide button (44px target, announces its state). */
export const PasswordField = React.forwardRef<HTMLInputElement, PasswordFieldProps>((props, ref) => {
  const { t } = useTranslation()
  const [visible, setVisible] = React.useState(false)
  return (
    <TextField
      ref={ref}
      {...props}
      type={visible ? 'text' : 'password'}
      endSlot={
        <button
          type="button"
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          className="inline-flex h-11 min-w-11 items-center justify-center rounded-sm px-2 text-sm font-medium text-accent underline-offset-4 hover:underline"
        >
          {visible ? t('auth.password.hide') : t('auth.password.show')}
        </button>
      }
    />
  )
})
PasswordField.displayName = 'PasswordField'
