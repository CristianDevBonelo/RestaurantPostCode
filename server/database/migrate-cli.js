import Database from "better-sqlite3"

import fs from "node:fs"

import os from "node:os"

import path from "node:path"

import { fileURLToPath } from "node:url"

import { runMigrations } from "./migrate.js"

function parseArguments(args) {
  const options = { databasePath: null, dryRun: false }

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index]

    if (argument === "--db") {
      options.databasePath = args[index + 1] ?? null

      index += 1
    } else if (argument === "--dry-run") {
      options.dryRun = true
    } else if (argument === "--help") {
      options.help = true
    } else {
      throw new Error(`Unknown argument: ${argument}`)
    }
  }

  return options
}

function cleanupTemporaryDatabase(databasePath) {
  for (const suffix of ["", "-wal", "-shm", "-journal"]) {
    const targetPath = `${databasePath}${suffix}`

    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath)
    }
  }
}

function printHelp() {
  console.log(
    "Usage: npm run db:migrate:dry-run -- --db <existing-sqlite-path> --dry-run",
  )

  console.log(
    "This command backs up the source database to a temporary file and migrates only the copy.",
  )

  console.log("It never applies migrations to the source database.")
}

async function main() {
  const options = parseArguments(process.argv.slice(2))

  if (options.help) {
    printHelp()

    return
  }

  if (!options.databasePath || !options.dryRun) {
    throw new Error(
      "Both --db <path> and --dry-run are required. No live-apply mode is available.",
    )
  }

  const sourcePath = path.resolve(options.databasePath)

  if (!fs.existsSync(sourcePath)) {
    throw new Error(`SQLite database does not exist: ${sourcePath}`)
  }

  const temporaryPath = path.join(
    os.tmpdir(),

    `restaurant-pos-migration-${process.pid}-${Date.now()}.sqlite`,
  )

  try {
    const source = new Database(sourcePath, {
      readonly: true,
      fileMustExist: true,
    })

    try {
      await source.backup(temporaryPath)
    } finally {
      source.close()
    }

    const copy = new Database(temporaryPath)

    copy.pragma("foreign_keys = ON")

    try {
      const results = runMigrations(copy)

      const integrity = copy.pragma("integrity_check", { simple: true })

      if (integrity !== "ok") {
        throw new Error(`SQLite integrity check failed: ${integrity}`)
      }

      const foreignKeyViolations = copy.pragma("foreign_key_check")

      if (foreignKeyViolations.length > 0) {
        throw new Error(
          `SQLite foreign key check failed: ${JSON.stringify(foreignKeyViolations)}`,
        )
      }

      const auditCount = copy
        .prepare("SELECT COUNT(*) AS count FROM legacy_money_conversion_audit")
        .get().count

      const status = copy
        .prepare(`
        SELECT COUNT(*) AS count
        FROM pos_orders
        WHERE money_version = 1
      `)
        .get().count

      console.log(
        JSON.stringify(
          {
            mode: "dry-run-copy-only",

            sourcePath,

            migrationsAppliedToCopy: results,

            convertedOrders: status,

            auditRows: auditCount,

            integrityCheck: integrity,

            foreignKeyViolations: foreignKeyViolations.length,

            sourceModified: false,
          },
          null,
          2,
        ),
      )
    } finally {
      copy.close()
    }
  } finally {
    cleanupTemporaryDatabase(temporaryPath)
  }
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  main().catch((error) => {
    console.error(error.message)

    process.exitCode = 1
  })
}
