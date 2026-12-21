import { useSearchParams } from 'react-router'

export function useTab<T extends string>(tabs: readonly T[]): [T, (tab: T) => void] {
  const [params, setParams] = useSearchParams()
  const asked = params.get('tab') as T
  return [tabs.includes(asked) ? asked : tabs[0]!, (tab: T) => setParams({ tab })]
}
