type Columns = Record<string, string>

const statement = /CREATE TABLE (\w+) \(([\s\S]*?)\n\) STRICT;|ALTER TABLE (\w+) RENAME TO (\w+);/g

function withoutTable(columns: Columns, table: string): Columns {
  return Object.fromEntries(Object.entries(columns).filter(([key]) => !key.startsWith(`${table}.`)))
}

function textColumns(table: string, body: string): Columns {
  const columns: Columns = {}
  for (const [line, column] of body.matchAll(/^\s*(\w+) TEXT\b.*$/gm)) {
    const check = new RegExp(`CHECK \\(${column} IN \\(([^)]*)\\)\\)`).exec(line)
    if (!check) continue
    const union = check[1]!.split(',').map((value) => value.trim()).join(' | ')
    columns[`${table}.${column}`] = line.includes('NOT NULL') ? union : `${union} | null`
  }
  return columns
}

export function allowedValues(columns: Columns, sql: string): Columns {
  let result = columns
  for (const [, created, body, from, to] of sql.matchAll(statement)) {
    if (created) {
      result = { ...withoutTable(result, created), ...textColumns(created, body!) }
    } else {
      const moved = Object.fromEntries(
        Object.entries(result).filter(([key]) => key.startsWith(`${from}.`)).map(([key, union]) => [`${to}${key.slice(from!.length)}`, union]),
      )
      result = { ...withoutTable(withoutTable(result, to!), from!), ...moved }
    }
  }
  return result
}
