import { z } from "zod"
import { attributesKeySchema, attributesSchema } from "./Attributes.js"
import {
    powerSchema,
    ritualSchema,
    customDisciplineSchema,
    homebrewSourceSchema
} from "./Disciplines.js"
import { ceremonySchema } from "./Ceremonies.js"
import { clanNameSchema, disciplineNameSchema, predatorTypeNameSchema } from "./NameSchemas.js"
import { skillsSchema } from "./Skills.js"
import { specialtySchema } from "./Specialties.js"
import { predatorTypeRulesSchema, predatorDisciplineSchema } from "./PredatorTypeRules.js"
import { clans } from "./Clans"
import { getAllKnownMeritsAndFlaws } from "./MeritsAndFlaws"
import type { Power } from "./Disciplines.js"
import {
    getPowerDisciplineIdentity,
    getPowerIdentity,
    getRitualIdentity
} from "~/utils/homebrewOptions"
import { getGenerationBonusXp } from "./Generation"
import { getPredatorDisciplineIdentity } from "./predatorTypeOptions"

export const clanBaneSchema = z.enum(["default", "variant"])
export type ClanBane = z.infer<typeof clanBaneSchema>

export const meritFlawSchema = z.object({
    name: z.string(),
    // Some official flaws, including Ingrained Discipline, cost zero dots.
    level: z.number().int().min(0),
    summary: z.string(),
    excludes: z.string().array(),
    type: z.union([z.literal("merit"), z.literal("flaw")]),
    clanCurse: z
        .enum([
            "Brujah",
            "Gangrel",
            "Nosferatu",
            "Malkavian",
            "Tremere",
            "Ventrue",
            "Toreador",
            "Lasombra",
            "Banu Haqim",
            "Ministry",
            "Ravnos",
            "Tzimisce",
            "Hecata",
            "Salubri"
        ])
        .optional(),
    text: z.string().optional(),
    homebrewSource: homebrewSourceSchema.optional()
})

export type MeritFlaw = z.infer<typeof meritFlawSchema>

export const touchstoneSchema = z.object({
    name: z.string(),
    description: z.string(),
    conviction: z.string()
})

export type Touchstone = z.infer<typeof touchstoneSchema>

export const schemaVersion = 14

export const disciplineLevelsSchema = z.record(z.string(), z.number().int().min(0).max(5))

export const customTextSchema = z.object({
    meritFlaws: z.record(z.string(), z.string()).default({}),
    skillSpecialties: z.record(z.string(), z.string()).default({}),
    disciplinePowers: z.record(z.string(), z.string()).default({})
})

const attributeDraftSchema = z.object({
    strongest: attributesKeySchema.nullable(),
    weakest: attributesKeySchema.nullable(),
    medium: attributesKeySchema.array()
})

const freeGrimoireChoiceSchema = z.object({
    identity: z.string(),
    addedByCreator: z.boolean()
})

export type AttributeSetting = z.infer<typeof attributeDraftSchema>
export type FreeGrimoireChoice = z.infer<typeof freeGrimoireChoiceSchema>

export const characterSchema = z.object({
    id: z.string().optional().default(""),
    name: z.string(),
    description: z.string(),
    sire: z.string(),
    player: z.string().optional().default(""),
    chronicle: z.string().optional().default(""),
    sect: z.string().optional().default(""),

    clan: clanNameSchema,
    clanBane: clanBaneSchema.optional().default("default"),
    homebrewClan: z
        .object({
            name: z.string(),
            description: z.string(),
            summary: z.string(),
            logo: z.string(),
            bane: z.string(),
            compulsion: z.string(),
            nativeDisciplines: disciplineNameSchema.array(),
            nativeDisciplineRefs: z
                .array(
                    z.object({
                        type: z.enum(["official", "homebrew"]),
                        name: disciplineNameSchema,
                        itemId: z.string().optional()
                    })
                )
                .optional(),
            excludedPredatorTypes: z.string().array(),
            excludedMeritsAndFlaws: z.string().array(),
            homebrewSource: homebrewSourceSchema
        })
        .optional(),
    predatorType: z.object({
        name: predatorTypeNameSchema,
        pickedDiscipline: disciplineNameSchema,
        pickedPowerId: z.string().optional(),
        pickedSpecialties: specialtySchema.array(),
        pickedMeritsAndFlaws: meritFlawSchema.array(),
        homebrew: predatorTypeRulesSchema
            .extend({ homebrewSource: homebrewSourceSchema })
            .optional(),
        pickedDisciplineRef: predatorDisciplineSchema.optional(),
        appliedSkillBonuses: z
            .object({ skill: skillsSchema.keyof(), dots: z.number().int().min(0).max(5) })
            .array()
            .optional()
    }),
    touchstones: touchstoneSchema.array(),
    ambition: z.string(),
    desire: z.string(),

    attributes: attributesSchema,
    attributeDraft: attributeDraftSchema.optional(),
    skills: skillsSchema,
    skillSpecialties: specialtySchema.array(),
    availableDisciplineNames: disciplineNameSchema.array(),
    disciplines: powerSchema.array(),
    disciplineLevels: disciplineLevelsSchema,
    rituals: ritualSchema.array(),
    ceremonies: ceremonySchema.array().optional().default([]),
    freeRitual: freeGrimoireChoiceSchema.optional(),
    freeCeremony: freeGrimoireChoiceSchema.optional(),
    customDisciplines: z
        .record(disciplineNameSchema, customDisciplineSchema)
        .optional()
        .default({}),

    bloodPotency: z.number().min(0).int(),
    generation: z.number().min(0).int(),

    maxHealth: z.number().min(0).int(),
    willpower: z.number().min(0).int(),
    experience: z.number().min(0).int(),
    generationBonusXp: z.number().min(0).int().optional(),
    humanity: z.number().min(0).int(),

    merits: meritFlawSchema.array(),
    flaws: meritFlawSchema.array(),
    customText: customTextSchema
        .optional()
        .default({ meritFlaws: {}, skillSpecialties: {}, disciplinePowers: {} }),

    notes: z.string().optional().default(""),

    ephemeral: z.object({
        hunger: z.number().min(0).int(),
        superficialDamage: z.number().min(0).int(),
        aggravatedDamage: z.number().min(0).int(),
        superficialWillpowerDamage: z.number().min(0).int(),
        aggravatedWillpowerDamage: z.number().min(0).int(),
        humanityStains: z.number().min(0).int(),
        experienceSpent: z.number().min(0).int()
    }),
    version: z.number().int().positive().optional().default(schemaVersion),
    characterVersion: z.number().int().min(0).optional().default(0)
})

export type Character = z.infer<typeof characterSchema>

export const getCharacterExcludedPredatorTypes = (character: Character): string[] =>
    character.homebrewClan?.excludedPredatorTypes ??
    clans[character.clan]?.excludedPredatorTypes ??
    []

export const getCharacterExcludedMeritsAndFlaws = (character: Character): string[] =>
    character.homebrewClan?.excludedMeritsAndFlaws ??
    clans[character.clan]?.excludedMeritsAndFlaws ??
    []

export const getEmptyCharacter = (): Character => {
    return {
        id: "",
        name: "",
        description: "",
        sire: "",
        player: "",
        chronicle: "",
        sect: "",

        clan: "",
        clanBane: "default",
        predatorType: {
            name: "",
            pickedDiscipline: "",
            pickedSpecialties: [],
            pickedMeritsAndFlaws: []
        },
        touchstones: [],
        ambition: "",
        desire: "",

        attributes: {
            strength: 1,
            dexterity: 1,
            stamina: 1,
            charisma: 1,
            manipulation: 1,
            composure: 1,
            intelligence: 1,
            wits: 1,
            resolve: 1
        },
        skills: {
            athletics: 0,
            brawl: 0,
            craft: 0,
            drive: 0,
            firearms: 0,
            melee: 0,
            larceny: 0,
            stealth: 0,
            survival: 0,
            "animal ken": 0,
            etiquette: 0,
            insight: 0,
            intimidation: 0,
            leadership: 0,
            performance: 0,
            persuasion: 0,
            streetwise: 0,
            subterfuge: 0,
            academics: 0,
            awareness: 0,
            finance: 0,
            investigation: 0,
            medicine: 0,
            occult: 0,
            politics: 0,
            science: 0,
            technology: 0
        },
        skillSpecialties: [],
        availableDisciplineNames: [],
        disciplines: [],
        disciplineLevels: {},
        rituals: [],
        ceremonies: [],
        customDisciplines: {},

        bloodPotency: 0,
        generation: 0,

        maxHealth: 0,
        willpower: 0,
        experience: 0,
        humanity: 0,

        merits: [],
        flaws: [],
        customText: {
            meritFlaws: {},
            skillSpecialties: {},
            disciplinePowers: {}
        },

        notes: "",

        ephemeral: {
            hunger: 0,
            superficialDamage: 0,
            aggravatedDamage: 0,
            superficialWillpowerDamage: 0,
            aggravatedWillpowerDamage: 0,
            humanityStains: 0,
            experienceSpent: 0
        },
        version: schemaVersion,
        characterVersion: 0
    }
}

// Serialise with sorted keys so the comparison does not depend on key order.
// A stored character can hold the same values in a different key order and must
// still count as equal.
export const stableStringify = (value: unknown): string => {
    if (Array.isArray(value)) {
        return `[${value.map(stableStringify).join(",")}]`
    }
    if (value !== null && typeof value === "object") {
        const record = value as Record<string, unknown>
        const entries = Object.keys(record)
            .filter((key) => record[key] !== undefined)
            .sort()
            .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
        return `{${entries.join(",")}}`
    }
    return JSON.stringify(value) ?? "null"
}

// Reports whether the character holds no meaningful content. Identity fields
// (id, name) and version fields are ignored, so an unnamed draft with no other
// changes counts as empty.
export const isCharacterEmpty = (character: Character): boolean => {
    const emptyCharacter = getEmptyCharacter()
    return (
        stableStringify({
            ...character,
            id: "",
            name: "",
            version: emptyCharacter.version,
            characterVersion: emptyCharacter.characterVersion
        }) === stableStringify(emptyCharacter)
    )
}

export const containsBloodSorcery = (powers: Power[]) =>
    powers.some((power) => getPowerDisciplineIdentity(power) === "official:blood sorcery")

export const containsOblivion = (powers: Power[]) =>
    powers.some((power) => getPowerDisciplineIdentity(power) === "official:oblivion")

export const getDisciplineLevel = (
    character: Pick<Character, "disciplineLevels">,
    disciplineIdentity: string
): number => character.disciplineLevels[disciplineIdentity] ?? 0

export const getDisciplineLevelsFromPowers = (powers: Power[]): Record<string, number> => {
    const levels: Record<string, number> = {}

    for (const power of powers) {
        const identity = getPowerDisciplineIdentity(power)
        levels[identity] = Math.min(5, (levels[identity] ?? 0) + 1)
    }

    return levels
}

export const increaseDisciplineLevelForPower = (
    character: Pick<Character, "disciplineLevels">,
    power: Power
): Record<string, number> => {
    const identity = getPowerDisciplineIdentity(power)
    const currentLevel = getDisciplineLevel(character, identity)

    return {
        ...character.disciplineLevels,
        [identity]: Math.min(5, currentLevel + 1)
    }
}

export const decreaseDisciplineLevelForPower = (
    character: Pick<Character, "disciplineLevels">,
    power: Power,
    remainingPowerCount: number
): Record<string, number> => {
    const identity = getPowerDisciplineIdentity(power)
    const currentLevel = getDisciplineLevel(character, identity)
    if (remainingPowerCount >= currentLevel) return character.disciplineLevels

    const nextLevel = Math.max(0, currentLevel - 1)

    if (nextLevel === 0) {
        const { [identity]: _, ...remainingLevels } = character.disciplineLevels
        return remainingLevels
    }

    return {
        ...character.disciplineLevels,
        [identity]: nextLevel
    }
}

// A legacy save can hold a primitive where an object is expected. Patching such a
// slot as an object throws a raw TypeError; guard the casts so validation raises a
// readable Zod error and the recovery flow can act on it instead.
export const isRecord = (value: unknown): value is Record<string, unknown> =>
    value !== null && typeof value === "object" && !Array.isArray(value)

export const applyCharacterCompatibilityPatches = (parsed: Record<string, unknown>): void => {
    if (!parsed["rituals"]) parsed["rituals"] = []
    if (!parsed["ceremonies"]) parsed["ceremonies"] = []
    if (isRecord(parsed["predatorType"])) {
        const predatorType = parsed["predatorType"]
        if (!predatorType["pickedMeritsAndFlaws"]) {
            predatorType["pickedMeritsAndFlaws"] = []
        }
    }
    if (parsed["availableDisciplineNames"] == null) {
        // Legacy drafts can have no clan yet. Keep unknown names for field-level
        // validation and repair instead of throwing an anonymous union error here.
        const homebrew = characterSchema.shape.homebrewClan.safeParse(parsed["homebrewClan"]).data
        const clan = clanNameSchema.safeParse(parsed["clan"]).data
        if (parsed["clan"] == null || (homebrew && !clan && parsed["clan"] === homebrew.name)) {
            parsed["clan"] = ""
        }
        const native = homebrew?.nativeDisciplines ?? clans[clan ?? ""].nativeDisciplines
        parsed["availableDisciplineNames"] = Array.from(new Set(native))
    }
    if (!parsed["notes"]) parsed["notes"] = ""
    if (!parsed["id"]) parsed["id"] = ""
    if (!parsed["player"]) parsed["player"] = ""
    if (!parsed["chronicle"]) parsed["chronicle"] = ""
    if (!parsed["sect"]) parsed["sect"] = ""
    if (!parsed["customDisciplines"]) parsed["customDisciplines"] = {}
    if (parsed["ephemeral"] == null) {
        // backwards compatibility for characters that were saved before ephemeral was added
        parsed["ephemeral"] = {
            hunger: 0,
            superficialDamage: 0,
            aggravatedDamage: 0,
            superficialWillpowerDamage: 0,
            aggravatedWillpowerDamage: 0,
            humanityStains: 0,
            experienceSpent: 0
        }
    } else if (isRecord(parsed["ephemeral"])) {
        // Ensure all ephemeral fields exist, defaulting to 0 if missing
        const ephemeral = parsed["ephemeral"]
        parsed["ephemeral"] = {
            hunger: ephemeral["hunger"] ?? 0,
            superficialDamage: ephemeral["superficialDamage"] ?? 0,
            aggravatedDamage: ephemeral["aggravatedDamage"] ?? 0,
            superficialWillpowerDamage: ephemeral["superficialWillpowerDamage"] ?? 0,
            aggravatedWillpowerDamage: ephemeral["aggravatedWillpowerDamage"] ?? 0,
            humanityStains: ephemeral["humanityStains"] ?? 0,
            experienceSpent: ephemeral["experienceSpent"] ?? 0
        }
    }

    patchV2ToV3Compatibility(parsed)
    patchV3ToV4Compatibility(parsed)
    patchV5ToV6Compatibility(parsed)
    patchV6ToV7Compatibility(parsed)
    patchV7ToV8Compatibility(parsed)
    patchV8ToV9Compatibility(parsed)
    patchV9ToV10Compatibility(parsed)
    patchV10ToV11Compatibility(parsed)
    patchV11ToV12Compatibility(parsed)
    patchV12ToV13Compatibility(parsed)
    patchV13ToV14Compatibility(parsed)

    parsed["version"] = schemaVersion
}

export const patchV11ToV12Compatibility = (parsed: Record<string, unknown>): void => {
    // Custom predator rules and applied grants are optional; official characters need no new data.
    if (typeof parsed["version"] !== "number" || parsed["version"] < 12) parsed["version"] = 12
}

export const patchV9ToV10Compatibility = (parsed: Record<string, unknown>): void => {
    // Zero-dot merits/flaws were already selectable and persisted by older clients.
    // Their data is valid: upgrade the version without removing or changing them.
    if (typeof parsed["version"] !== "number" || parsed["version"] < 10) {
        parsed["version"] = 10
    }
}

export const patchV10ToV11Compatibility = (parsed: Record<string, unknown>): void => {
    if (typeof parsed["version"] !== "number" || parsed["version"] < 11) {
        const customText =
            parsed["customText"] && typeof parsed["customText"] === "object"
                ? (parsed["customText"] as Record<string, unknown>)
                : {}
        parsed["customText"] = {
            meritFlaws: customText["meritFlaws"] ?? {},
            skillSpecialties: customText["skillSpecialties"] ?? {},
            disciplinePowers: customText["disciplinePowers"] ?? {}
        }
        parsed["version"] = 11
    }
}

export const patchV7ToV8Compatibility = (parsed: Record<string, unknown>): void => {
    if (
        (typeof parsed["version"] !== "number" || parsed["version"] < 8) &&
        !parsed["homebrewClan"]
    ) {
        delete parsed["homebrewClan"]
    }
}

export const patchV8ToV9Compatibility = (parsed: Record<string, unknown>): void => {
    // Some newer saves also lack ratings. Never overwrite stored dots, which
    // can legitimately exceed the number of powers.
    if (parsed["disciplineLevels"] == null) {
        const powers = Array.isArray(parsed["disciplines"])
            ? parsed["disciplines"].flatMap((entry) => powerSchema.safeParse(entry).data ?? [])
            : []
        parsed["disciplineLevels"] = getDisciplineLevelsFromPowers(powers)
    }
}

export const patchV2ToV3Compatibility = (parsed: Record<string, unknown>): void => {
    const knownMeritsAndFlaws = getAllKnownMeritsAndFlaws()

    const updateMeritFlawExcludes = (meritFlaw: Record<string, unknown>) => {
        const name = meritFlaw["name"]
        if (typeof name === "string") {
            const known = knownMeritsAndFlaws.get(name)
            meritFlaw["excludes"] = known?.excludes ?? []
        }
    }

    if (Array.isArray(parsed["merits"])) {
        parsed["merits"].forEach((merit: unknown) => {
            if (merit && typeof merit === "object") {
                updateMeritFlawExcludes(merit as Record<string, unknown>)
            }
        })
    }

    if (Array.isArray(parsed["flaws"])) {
        parsed["flaws"].forEach((flaw: unknown) => {
            if (flaw && typeof flaw === "object") {
                updateMeritFlawExcludes(flaw as Record<string, unknown>)
            }
        })
    }

    if (isRecord(parsed["predatorType"])) {
        const predatorType = parsed["predatorType"]
        if (Array.isArray(predatorType["pickedMeritsAndFlaws"]) && !predatorType["homebrew"]) {
            predatorType["pickedMeritsAndFlaws"].forEach((meritFlaw: unknown) => {
                if (meritFlaw && typeof meritFlaw === "object") {
                    updateMeritFlawExcludes(meritFlaw as Record<string, unknown>)
                }
            })
        }
    }
}

export const patchV3ToV4Compatibility = (parsed: Record<string, unknown>): void => {
    if (parsed["characterVersion"] === undefined || parsed["characterVersion"] === null) {
        parsed["characterVersion"] = 0
    }
}

export const patchV5ToV6Compatibility = (parsed: Record<string, unknown>): void => {
    if (!Array.isArray(parsed["ceremonies"])) {
        parsed["ceremonies"] = []
    }
}

export const patchV6ToV7Compatibility = (parsed: Record<string, unknown>): void => {
    if (parsed["clanBane"] === undefined || parsed["clanBane"] === null) {
        parsed["clanBane"] = "default"
    }
}

export const patchV12ToV13Compatibility = (parsed: Record<string, unknown>): void => {
    // Existing free-text Clan Curse descriptions are preserved without guessing a clan.
    if (typeof parsed["version"] !== "number" || parsed["version"] < 13) parsed["version"] = 13
}

export const patchV13ToV14Compatibility = (parsed: Record<string, unknown>): void => {
    if (typeof parsed["version"] === "number" && parsed["version"] >= 14) return

    // Older saves only record the total. Recognize the standard grant when it fits
    // in that total and preserve every XP point, including any ambiguous surplus.
    const generation = parsed["generation"]
    const experience = parsed["experience"]
    if (
        parsed["generationBonusXp"] === undefined &&
        typeof generation === "number" &&
        typeof experience === "number"
    ) {
        const bonus = getGenerationBonusXp(generation)
        parsed["generationBonusXp"] = experience >= bonus ? bonus : 0
    }

    const rawPredatorType = parsed["predatorType"]
    const { predatorType, disciplines, disciplineLevels } =
        characterSchema
            .pick({ predatorType: true, disciplines: true, disciplineLevels: true })
            .partial()
            .safeParse(parsed).data ?? {}
    if (
        isRecord(rawPredatorType) &&
        predatorType?.name &&
        predatorType.pickedDiscipline &&
        !predatorType.pickedPowerId &&
        disciplines &&
        disciplineLevels
    ) {
        const identity = getPredatorDisciplineIdentity({ predatorType })
        const candidates = disciplines.filter(
            (power) => getPowerDisciplineIdentity(power) === identity
        )
        // A sheet predator change can grant a dot without a power. In that case
        // a lone matching power could have been purchased after the dot was granted.
        if (
            candidates.length === 1 &&
            disciplineLevels[identity] === 1 &&
            candidates[0].level === 1
        ) {
            parsed["predatorType"] = {
                ...rawPredatorType,
                pickedPowerId: getPowerIdentity(candidates[0])
            }
        }
    }

    // Legacy ritual and ceremony arrays do not distinguish free picks from learned entries.
    // Leave their provenance unknown so replacing a free pick cannot erase an older entry.
    parsed["version"] = 14
}

// Sheet edits can remove chosen entries independently of the creator. Drop their
// markers as well, so a later purchase of the same entry is treated as learned.
export const clearMissingCreatorChoices = (character: Character): Character => {
    const { predatorType, disciplines, freeRitual, rituals, freeCeremony, ceremonies } = character
    return {
        ...character,
        predatorType:
            predatorType.pickedPowerId &&
            !disciplines.some((power) => getPowerIdentity(power) === predatorType.pickedPowerId)
                ? { ...predatorType, pickedPowerId: undefined }
                : predatorType,
        freeRitual:
            freeRitual &&
            rituals.some((ritual) => getRitualIdentity(ritual) === freeRitual.identity)
                ? freeRitual
                : undefined,
        freeCeremony:
            freeCeremony &&
            ceremonies.some((ceremony) => getRitualIdentity(ceremony) === freeCeremony.identity)
                ? freeCeremony
                : undefined
    }
}
