import { test, expect } from '@playwright/test'

const passwordValue = ' Practice-password123! '
const unauthorized = { error: { code: 'UNAUTHORIZED', message: 'Please log in to continue.' } }

// Isolate these UI checks from the running backend, database, and email service.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', route => route.fulfill({ status: 401, json: unauthorized }))
})

async function trackSubmissions(page) {
  await page.locator('form').evaluate(form => {
    form.dataset.submissions = '0'
    form.addEventListener('submit', event => {
      event.preventDefault()
      form.dataset.submissions = String(Number(form.dataset.submissions) + 1)
    })
  })
}

test('login toggles visibility without changing the password or submitting the form', async ({ page }) => {
  await page.goto('/login')
  const password = page.getByLabel('Password', { exact: true })
  await expect(password).toHaveAttribute('type', 'password')
  await expect(password).toHaveAttribute('autocomplete', 'current-password')
  await password.fill(passwordValue)
  await trackSubmissions(page)

  const show = page.getByRole('button', { name: 'Show password', exact: true })
  await expect(show).toHaveAttribute('aria-controls', 'password')
  await show.click()
  await expect(password).toHaveAttribute('type', 'text')
  await expect(password).toHaveValue(passwordValue)
  await page.getByRole('button', { name: 'Hide password', exact: true }).click()
  await expect(password).toHaveAttribute('type', 'password')
  await expect(password).toHaveValue(passwordValue)
  await expect(page.locator('form')).toHaveAttribute('data-submissions', '0')
})

test('signup supports keyboard activation and keeps the new password intact', async ({ page }) => {
  await page.goto('/create-account')
  const password = page.getByLabel('Password', { exact: true })
  await expect(password).toHaveAttribute('type', 'password')
  await expect(password).toHaveAttribute('autocomplete', 'new-password')
  await password.fill(passwordValue)
  await trackSubmissions(page)

  const toggle = page.getByRole('button', { name: 'Show password', exact: true })
  await toggle.focus()
  await page.keyboard.press('Space')
  await expect(password).toHaveAttribute('type', 'text')
  await expect(page.getByRole('button', { name: 'Hide password', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(password).toHaveAttribute('type', 'password')
  await expect(password).toHaveValue(passwordValue)
  await expect(page.locator('form')).toHaveAttribute('data-submissions', '0')
})

test('reset-password fields toggle independently and preserve both submitted values', async ({ page }) => {
  // A syntactically valid fixture token renders the form; no reset is submitted.
  await page.goto('/reset-password#token=' + 'a'.repeat(64))
  const password = page.getByLabel('New password', { exact: true })
  const confirmation = page.getByLabel('Confirm new password', { exact: true })
  await expect(password).toHaveAttribute('type', 'password')
  await expect(confirmation).toHaveAttribute('type', 'password')
  await password.fill(passwordValue)
  await confirmation.fill(passwordValue)
  await trackSubmissions(page)

  await page.getByRole('button', { name: 'Show new password', exact: true }).click()
  await expect(password).toHaveAttribute('type', 'text')
  await expect(confirmation).toHaveAttribute('type', 'password')
  await page.getByRole('button', { name: 'Show confirm new password', exact: true }).click()
  await expect(confirmation).toHaveAttribute('type', 'text')
  await page.getByRole('button', { name: 'Hide new password', exact: true }).click()
  await expect(password).toHaveAttribute('type', 'password')
  await expect(confirmation).toHaveAttribute('type', 'text')
  await expect(password).toHaveValue(passwordValue)
  await expect(confirmation).toHaveValue(passwordValue)
  await expect(page.locator('form')).toHaveAttribute('data-submissions', '0')
})

test('submission disables the toggle and sends the unchanged password', async ({ page }) => {
  let releaseLogin
  const pendingLogin = new Promise(resolve => { releaseLogin = resolve })
  let receiveRequest
  const requestReceived = new Promise(resolve => { receiveRequest = resolve })
  await page.route('**/api/auth/login', async route => {
    receiveRequest(route.request().postDataJSON())
    await pendingLogin
    await route.fulfill({ status: 401, json: { error: { code: 'INVALID_CREDENTIALS', message: 'Email or password is incorrect.' } } })
  })
  await page.goto('/login')
  await page.getByLabel('Email', { exact: true }).fill('visibility-test@example.com')
  const password = page.getByLabel('Password', { exact: true })
  await password.fill(passwordValue)
  await page.getByRole('button', { name: 'Show password', exact: true }).click()
  const toggle = page.getByRole('button', { name: 'Hide password', exact: true })
  try {
    await page.getByRole('button', { name: 'Log in', exact: true }).click()
    await expect(password).toBeDisabled()
    await expect(toggle).toBeDisabled()
    expect(await requestReceived).toEqual({ email: 'visibility-test@example.com', password: passwordValue })
  } finally {
    releaseLogin()
  }
  await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.')
  await expect(toggle).toBeEnabled()
  await toggle.click()
  await expect(password).toHaveAttribute('type', 'password')
  await expect(password).toHaveValue(passwordValue)
  await expect(page.getByRole('alert')).toHaveText('Email or password is incorrect.')
})

test('text and email fields do not get password controls', async ({ page }) => {
  await page.goto('/create-account')
  await expect(page.getByLabel('Name', { exact: true })).toHaveAttribute('type', 'text')
  await expect(page.getByLabel('Email', { exact: true })).toHaveAttribute('type', 'email')
  await expect(page.locator('button[aria-controls]')).toHaveCount(1)
  await page.goto('/forgot-password')
  await expect(page.getByLabel('Email', { exact: true })).toHaveAttribute('type', 'email')
  await expect(page.locator('button[aria-controls]')).toHaveCount(0)
})
