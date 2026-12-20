type Columns = Record<string, string>

const statement = /CREATE TABLE (\w+) \(([\s\S]*?)\n\) STRICT;|ALTER TABLE (\w+) RENAME TO (\w+);|ALTER TABLE (\w+) ADD COLUMN (.*);|ALTER TABLE (\w+) RENAME COLUMN (\w+) TO (\w+);/g

function withoutTable(columns: Columns, table: string): Columns {
  return Object.fromEntries(Object.entries(columns).filter(([key]) => !key.startsWith(`${table}.`)))
}

function textColumns(table: string, body: string): Columns {
  const columns: Columns = {}
  for (const [line, column] of body.matchAll(/^\s*(\w+) TEXT\b.*$/gm)) {
    const check = new RegExp(`CHECK \\(${column} IN \\(([^)]*)\\)\\)`).exec(line)
    if (!check) continue
    const union = check[1]!.split(',').map((value) => value.trim()).join(' | ')
    const type = line.includes('NOT NULL') ? union : `${union} | null`
    columns[`${table}.${column}`] = line.includes(' DEFAULT ') ? `Generated<${type}>` : type
  }
  return columns
}

export function allowedValues(columns: Columns, sql: string): Columns {
  let result = columns
  for (const [, created, body, from, to, added, column, renamedIn, oldName, newName] of sql.matchAll(statement)) {
    if (renamedIn) {
      const { [`${renamedIn}.${oldName}`]: union, ...rest } = result
      result = union === undefined ? result : { ...rest, [`${renamedIn}.${newName}`]: union }
    } else if (added) {
      result = { ...result, ...textColumns(added, column!) }
    } else if (created) {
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
