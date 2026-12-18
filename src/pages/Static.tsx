import { Button, Typography } from '@mui/material'
import { Link as RouterLink } from 'react-router'
import { Layout } from '../components/Layout.tsx'
import { copy } from '../copy.ts'

const paragraph = (text: string) => (
  <Typography key={text} sx={{ mb: 1.5 }}>
    {text}
  </Typography>
)

export function Privacy() {
  return (
    <Layout width="md">
      <Typography variant="h4" component="h1" gutterBottom>
        {copy.privacy.title}
      </Typography>
      {copy.privacy.sections.map((section) => (
        <section key={section.heading}>
          <Typography variant="h6" component="h2" sx={{ mt: 3, mb: 1 }}>
            {section.heading}
          </Typography>
          {section.body.map(paragraph)}
        </section>
      ))}
    </Layout>
  )
}

export function Terms() {
  return (
    <Layout width="md">
      <Typography variant="h4" component="h1" gutterBottom>
        {copy.terms.title}
      </Typography>
      {copy.terms.body.map(paragraph)}
    </Layout>
  )
}

export function NotFound() {
  return (
    <Layout width="md">
      <Typography variant="h4" component="h1" gutterBottom>
        {copy.notFound.title}
      </Typography>
      {paragraph(copy.notFound.body)}
      <Button variant="outlined" component={RouterLink} to="/">
        {copy.notFound.home}
      </Button>
    </Layout>
  )
}
