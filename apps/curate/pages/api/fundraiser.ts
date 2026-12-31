import {
    getCampaignEditorState,
    getSelectableCampaignIds,
    isCampaignId,
    isKvWriteConfigured,
    setCampaignGoal,
    setCampaignManual,
} from "@phylopic/fundraiser"
import { HTTPError } from "~/http/HTTPError"
import { createHandler } from "~/http/createHandler"
import { operate, parseOperation } from "~/operations/operate"
import type SourceClient from "~/source/SourceClient"

const checkConfigured = (client: SourceClient) => {
    // There is no local stand-in for this storage, so local mode must not reach the live one.
    if (client.mode === "local" || !isKvWriteConfigured()) {
        throw new HTTPError(503, "Fundraiser storage is not configured.")
    }
}

const getCents = (value: unknown, field: string) => {
    if (value === undefined) {
        return undefined
    }
    if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
        throw new HTTPError(400, `\`${field}\` must be a whole number of cents.`)
    }
    return value
}

export default createHandler({
    GET: async ({ client, query }) => {
        checkConfigured(client)
        const campaign = query.campaign ?? getSelectableCampaignIds()[0]
        if (typeof campaign !== "string" || !isCampaignId(campaign)) {
            throw new HTTPError(400, "Invalid campaign.")
        }
        return await getCampaignEditorState(campaign)
    },
    PATCH: async ({ body, client }) => {
        checkConfigured(client)
        const { fields, options } = parseOperation(body, ["campaign", "goalCents", "manualCents"])
        const { campaign } = fields
        if (typeof campaign !== "string" || !isCampaignId(campaign)) {
            throw new HTTPError(400, "Invalid campaign.")
        }
        const goalCents = getCents(fields.goalCents, "goalCents")
        const manualCents = getCents(fields.manualCents, "manualCents")
        return await operate(
            client,
            options,
            { operation: "edit-fundraiser", target: campaign, undoable: false },
            async () => ({
                apply: async () => {
                    if (goalCents !== undefined) {
                        await setCampaignGoal(campaign, goalCents)
                    }
                    if (manualCents !== undefined) {
                        await setCampaignManual(campaign, manualCents)
                    }
                },
                result: { before: await getCampaignEditorState(campaign), goalCents, manualCents },
            }),
        )
    },
})
