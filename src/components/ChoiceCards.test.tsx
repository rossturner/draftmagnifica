import { screen, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { renderUi } from '../test/render.tsx'
import { type Choice, ChoiceCards } from './ChoiceCards.tsx'

type Fruit = 'apple' | 'pear' | 'plum'
const choices: Choice<Fruit>[] = [
  { value: 'apple', title: 'Apple', text: 'Crisp.', art: 'steps', settings: <input aria-label="How many apples" /> },
  { value: 'pear', title: 'Pear', text: 'Soft.', art: 'steps' },
  { value: 'plum', title: 'Plum', text: 'Later.', art: 'steps', comingLater: true, labels: ['Needs a tree'] },
]

function Example() {
  const [value, setValue] = useState<Fruit>('apple')
  return <ChoiceCards label="Fruit" value={value} onChange={setValue} choices={choices} />
}

describe('choice cards', () => {
  it('is one radio group named for its step, with a radio named for each card', () => {
    renderUi(<Example />)
    const group = screen.getByRole('radiogroup', { name: 'Fruit' })
    expect(within(group).getAllByRole('radio')).toHaveLength(3)
    expect(within(group).getByRole('radio', { name: 'Apple' })).toHaveProperty('checked', true)
    expect(within(group).getByRole('radio', { name: 'Pear' })).toHaveProperty('checked', false)
  })

  it('shows a card’s settings only while it is selected, as controls of their own', async () => {
    const { user } = renderUi(<Example />)
    const field = screen.getByLabelText('How many apples')
    expect(field.closest('label')).toBeNull()
    await user.type(field, '3')
    expect(screen.getByRole('radio', { name: 'Apple' })).toHaveProperty('checked', true)
    await user.click(screen.getByText('Soft.'))
    expect(screen.queryByLabelText('How many apples')).toBeNull()
  })

  it('marks a card that is not built as coming later, and does not let it be chosen', async () => {
    const { user } = renderUi(<Example />)
    const plum = screen.getByRole('radio', { name: 'Plum' })
    expect(plum).toHaveProperty('disabled', true)
    expect(screen.getByText('Coming later')).toBeTruthy()
    expect(screen.getByText('Needs a tree')).toBeTruthy()
    await user.click(screen.getByText('Later.'))
    expect(screen.getByRole('radio', { name: 'Apple' })).toHaveProperty('checked', true)
  })
})
