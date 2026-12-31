import type { Patchable } from "../../interfaces/Patchable"
import type { PGClientProvider } from "../../interfaces/PGClientProvider"
import type { EditField } from "./fields/EditField"
import type { IDField } from "./fields/IDField"
import { PGEditor } from "./PGEditor"
import { prepareValue } from "./preparation/prepareValue"

export class PGPatcher<T> extends PGEditor<T> implements Patchable<T> {
    constructor(
        provider: PGClientProvider,
        table: string,
        identifiers: readonly IDField[],
        fields: readonly EditField<T>[],
        normalize?: (value: T) => T,
    ) {
        super(provider, table, identifiers, fields, normalize)
    }
    public async patch(value: Partial<T>) {
        const updateable = this.fields.filter(field => field.updateable)
        if (updateable.some(field => field.property in value)) {
            if (!("modified" in value) && updateable.some(field => field.property === "modified")) {
                value = { ...value, modified: new Date().toISOString() }
            }
            const keys = Object.keys(value)
            const client = await this.provider.getPG()
            await client.query(
                `UPDATE ${this.table} SET ${this.patchUpdates(
                    keys,
                )} WHERE ${this.identification()} AND disabled=0::bit`,
                [...this.identificationValues(), ...this.patchValues(value)],
            )
        }
    }
    protected patchUpdates(keys: readonly string[]) {
        return this.fields
            .filter(field => field.updateable && keys.includes(field.property))
            .map((field, index) => `${field.column}=$${index + this.identifiers.length + 1}::${field.type}`)
            .join(",")
    }
    protected patchValues(value: Partial<T>) {
        const keys = Object.keys(value)
        return this.fields
            .filter(field => field.updateable && keys.includes(field.property))
            .map(field => prepareValue(value[field.property]))
    }
}
