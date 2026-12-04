/**
 * A better-sqlite3-compatible driver over bun:sqlite.
 *
 * The Compute runtime boots services with Bun, which cannot load the
 * better-sqlite3 native addon. This shim provides the surface the app and
 * knex/better-auth use: `new Database(path, options)`, `prepare()` statements
 * with `reader`/`all()`/`run()`/`get()`/`iterate()`, `exec()`, `close()`,
 * `defaultSafeIntegers()` and `unsafeMode()`. It is only loaded when running
 * under Bun; Node keeps the real better-sqlite3.
 */
const { Database: BunSqliteDatabase } = require("bun:sqlite");

/**
 * better-sqlite3 returns plain numbers unless `safeIntegers` is on; bun:sqlite
 * may hand back bigint for out-of-range values, so bring them back to numbers.
 * @param {any} value
 * @returns {any}
 */
function numberify(value) {
    return typeof value === "bigint" ? Number(value) : value;
}

/**
 * @param {Record<string, any> | undefined} row
 * @returns {Record<string, any> | undefined}
 */
function numberifyRow(row) {
    if (!row) {
        return row;
    }
    for (const key of Object.keys(row)) {
        if (typeof row[key] === "bigint") {
            row[key] = Number(row[key]);
        }
    }
    return row;
}

/**
 * knex and better-auth pass bindings either as a single array or as
 * variadic arguments; normalize to a parameter list.
 * @param {any[]} args
 * @returns {any[]}
 */
function toParams(args) {
    if (args.length === 1 && Array.isArray(args[0])) {
        return args[0];
    }
    return args;
}

class Statement {
    /**
     * @param {any} stmt A bun:sqlite statement
     */
    constructor(stmt) {
        this._stmt = stmt;
        // Same semantics as better-sqlite3's `reader`: the statement returns rows.
        this.reader = stmt.columnNames.length > 0;
        this._safeIntegers = false;
    }

    /**
     * @param {boolean} state
     * @returns {Statement}
     */
    safeIntegers(state) {
        this._safeIntegers = state;
        this._stmt.safeIntegers(state);
        return this;
    }

    /**
     * @param  {...any} args
     * @returns {any[]}
     */
    all(...args) {
        const rows = this._stmt.all(...toParams(args));
        if (!this._safeIntegers) {
            for (const row of rows) {
                numberifyRow(row);
            }
        }
        return rows;
    }

    /**
     * @param  {...any} args
     * @returns {any}
     */
    get(...args) {
        const row = this._stmt.get(...toParams(args));
        return this._safeIntegers ? row : numberifyRow(row);
    }

    /**
     * @param  {...any} args
     * @returns {{ changes: number|bigint, lastInsertRowid: number|bigint }}
     */
    run(...args) {
        const response = this._stmt.run(...toParams(args));
        return {
            changes: numberify(response.changes),
            lastInsertRowid: numberify(response.lastInsertRowid),
        };
    }

    /**
     * @param  {...any} args
     * @returns {Iterable<any>}
     */
    iterate(...args) {
        return this._stmt.iterate(...toParams(args));
    }

    /**
     * @param  {...any} args
     * @returns {Iterable<any>}
     */
    values(...args) {
        return this._stmt.values(...toParams(args));
    }
}

class Database {
    /**
     * @param {string} path
     * @param {{ readonly?: boolean }=} options
     */
    constructor(path, options) {
        // bun:sqlite rejects an options object unless it sets readonly: true.
        this._db = options?.readonly
            ? new BunSqliteDatabase(path, { readonly: true })
            : new BunSqliteDatabase(path);
        this._safeIntegers = false;
    }

    get open() {
        return this._db.isClosed !== true;
    }

    /**
     * @param {boolean} state
     */
    defaultSafeIntegers(state) {
        this._safeIntegers = state;
    }

    unsafeMode() {
        // bun:sqlite has no unsafe mode; PRAGMAs still work through exec().
    }

    /**
     * @param {string} sql
     */
    exec(sql) {
        this._db.exec(sql);
    }

    /**
     * @param {string} sql
     * @returns {Statement}
     */
    prepare(sql) {
        const stmt = new Statement(this._db.prepare(sql));
        if (this._safeIntegers !== false) {
            stmt.safeIntegers(this._safeIntegers);
        }
        return stmt;
    }

    close() {
        this._db.close();
    }
}

module.exports = Database;
