import { screen } from '@testing-library/react'
import { useState } from 'react'
import { expect, it } from 'vitest'
import { blank, detailsBody } from '../pages/gameForm.ts'
import { renderUi } from '../test/render.tsx'
import { PlannedDate } from './PlannedDate.tsx'

function Form() {
  const [values, setValues] = useState(blank)
  return (
    <>
      <PlannedDate values={values} set={(changes) => setValues((now) => ({ ...now, ...changes }))} />
      <output>{detailsBody(values).plannedDate}</output>
    </>
  )
}
const sent = () => screen.getByRole('status').textContent

it('sends the chosen month, or an exact day', async () => {
  const { user } = renderUi(<Form />)
  await user.click(screen.getByRole('button', { name: 'Month' }))
  await user.click(screen.getByRole('button', { name: /Choose date/ }))
  await user.click(await screen.findByRole('radio', { name: 'March' }))
  expect(sent()).toMatch(/^\d{4}-03$/)
  await user.click(screen.getByRole('button', { name: 'Exact day', hidden: true }))
  await user.click(screen.getByRole('button', { name: /Choose date/ }))
  await user.click(await screen.findByRole('gridcell', { name: '15' }))
  expect(sent()).toMatch(/^\d{4}-\d{2}-15$/)
})
