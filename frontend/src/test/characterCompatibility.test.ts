import { describe, expect, it } from "vitest"
import {
    applyCharacterCompatibilityPatches,
    characterSchema,
    getDisciplineLevelsFromPowers,
    decreaseDisciplineLevelForPower,
    getCharacterExcludedMeritsAndFlaws,
    getCharacterExcludedPredatorTypes,
    getEmptyCharacter,
    increaseDisciplineLevelForPower,
    schemaVersion
} from "~/data/Character"
import { disciplines } from "~/data/Disciplines"
import { getClanBaneText, getClanCompulsionText } from "~/data/VariantClanBanes"

describe("character compatibility patches", () => {
    it("adds ceremonies to pre-v6 characters", () => {
        const parsed: Record<string, unknown> = {
            version: 5,
            rituals: [],
            availableDisciplineNames: [],
            predatorType: {
                pickedMeritsAndFlaws: []
            }
        }

        applyCharacterCompatibilityPatches(parsed)

        expect(parsed.ceremonies).toEqual([])
        expect(parsed.version).toBe(schemaVersion)
    })

    it("does not throw when a legacy primitive sits in an object slot", () => {
        for (const slot of ["predatorType", "ephemeral"] as const) {
            const parsed: Record<string, unknown> = {
                version: 6,
                rituals: [],
                ceremonies: [],
                availableDisciplineNames: [],
                predatorType: { pickedMeritsAndFlaws: [] },
                [slot]: "legacy"
            }

            expect(() => applyCharacterCompatibilityPatches(parsed)).not.toThrow()
        }
    })

    it("leaves malformed object slots for validation instead of silently resetting them", () => {
        for (const slot of ["predatorType", "ephemeral"] as const) {
            for (const value of [25, "legacy", true, []]) {
                const parsed = { ...getEmptyCharacter(), [slot]: value }
                expect(() => applyCharacterCompatibilityPatches(parsed)).not.toThrow()
                expect(parsed[slot]).toEqual(value)
                expect(characterSchema.safeParse(parsed).success).toBe(false)
            }
        }
    })

    it("sets the default clan bane on pre-v7 characters", () => {
        const parsed: Record<string, unknown> = {
            version: 6,
            rituals: [],
            ceremonies: [],
            availableDisciplineNames: [],
            predatorType: {
                pickedMeritsAndFlaws: []
            }
        }

        applyCharacterCompatibilityPatches(parsed)

        expect(parsed.clanBane).toBe("default")
        expect(parsed.version).toBe(schemaVersion)
    })

    it("upgrades pre-v8 characters without inventing a Homebrew clan source", () => {
        const parsed: Record<string, unknown> = {
            version: 7,
            rituals: [],
            ceremonies: [],
            availableDisciplineNames: [],
            predatorType: { pickedMeritsAndFlaws: [] }
        }

        applyCharacterCompatibilityPatches(parsed)

        expect(parsed.homebrewClan).toBeUndefined()
        expect(parsed.version).toBe(schemaVersion)
    })

    it("loads an unversioned draft without a clan or discipline list", () => {
        const parsed = {
            ...getEmptyCharacter(),
            version: undefined,
            clan: undefined,
            availableDisciplineNames: undefined
        }
        applyCharacterCompatibilityPatches(parsed)
        expect(characterSchema.parse(parsed)).toMatchObject({
            clan: "",
            availableDisciplineNames: []
        })
    })

    it.each([8, 10, 11, schemaVersion])(
        "rebuilds missing v%i discipline ratings from selected powers",
        (version) => {
            const parsed: Record<string, unknown> = {
                ...getEmptyCharacter(),
                version,
                disciplines: [
                    disciplines.celerity.powers[0],
                    disciplines.celerity.powers[1],
                    disciplines.potence.powers[0]
                ],
                disciplineLevels: undefined
            }

            applyCharacterCompatibilityPatches(parsed)

            expect(parsed.disciplineLevels).toEqual({
                "official:celerity": 2,
                "official:potence": 1
            })
            expect(parsed.version).toBe(schemaVersion)
        }
    )

    it("retains stored ratings even when they differ from power counts", () => {
        const parsed = {
            ...getEmptyCharacter(),
            version: 10,
            disciplineLevels: { "official:celerity": 3 }
        }
        applyCharacterCompatibilityPatches(parsed)
        expect(parsed.disciplineLevels).toEqual({ "official:celerity": 3 })
    })

    it.each(["availableDisciplineNames", "disciplineLevels"])(
        "keeps malformed %s values visible for repair",
        (field) => {
            for (const value of ["", false, 0]) {
                const parsed: Record<string, unknown> = {
                    ...getEmptyCharacter(),
                    version: 8,
                    [field]: value
                }
                applyCharacterCompatibilityPatches(parsed)
                expect(parsed[field]).toBe(value)
                expect(characterSchema.safeParse(parsed).success).toBe(false)
            }
        }
    )

    it("adds empty custom-text maps to pre-v11 characters", () => {
        const parsed: Record<string, unknown> = {
            ...getEmptyCharacter(),
            version: 10
        }
        delete parsed.customText

        applyCharacterCompatibilityPatches(parsed)

        expect(parsed.customText).toEqual({
            meritFlaws: {},
            skillSpecialties: {},
            disciplinePowers: {}
        })
        expect(parsed.version).toBe(schemaVersion)
    })

    it("raises a stored discipline rating by one when a power is added", () => {
        const character = getEmptyCharacter()
        character.disciplineLevels = { "official:celerity": 2 }

        expect(increaseDisciplineLevelForPower(character, disciplines.celerity.powers[4])).toEqual({
            "official:celerity": 3
        })
        expect(
            getDisciplineLevelsFromPowers([
                disciplines.celerity.powers[0],
                disciplines.celerity.powers[1]
            ])
        ).toEqual({ "official:celerity": 2 })
    })

    it("only lowers a discipline rating when too few powers remain to support it", () => {
        const character = getEmptyCharacter()
        character.disciplineLevels = { "official:celerity": 3, "official:potence": 1 }

        expect(
            decreaseDisciplineLevelForPower(character, disciplines.celerity.powers[0], 3)
        ).toEqual(character.disciplineLevels)
        expect(
            decreaseDisciplineLevelForPower(character, disciplines.celerity.powers[0], 2)
        ).toEqual({ "official:celerity": 2, "official:potence": 1 })
        expect(
            decreaseDisciplineLevelForPower(
                { disciplineLevels: { "official:celerity": 1 } },
                disciplines.celerity.powers[0],
                0
            )
        ).toEqual({})
    })

    it("uses Homebrew clan predator-type exclusions", () => {
        const character = getEmptyCharacter()
        character.homebrewClan = {
            name: "Moonborn",
            summary: "",
            description: "",
            logo: "",
            bane: "Moonlight",
            compulsion: "Wander",
            nativeDisciplines: ["auspex"],
            excludedPredatorTypes: ["Alleycat"],
            excludedMeritsAndFlaws: ["Beautiful"],
            homebrewSource: {
                itemId: "clan-1",
                collectionId: "collection-1",
                collectionName: "Night Arts"
            }
        }

        expect(getCharacterExcludedPredatorTypes(character)).toEqual(["Alleycat"])
        expect(getCharacterExcludedMeritsAndFlaws(character)).toEqual(["Beautiful"])
    })

    it("recovers a legacy homebrew clan using its saved definition", () => {
        const parsed = {
            ...getEmptyCharacter(),
            clan: "Moonborn",
            availableDisciplineNames: undefined,
            homebrewClan: {
                name: "Moonborn",
                summary: "",
                description: "",
                logo: "",
                bane: "",
                compulsion: "",
                nativeDisciplines: ["auspex"],
                excludedPredatorTypes: [],
                excludedMeritsAndFlaws: [],
                homebrewSource: {
                    itemId: "clan-1",
                    collectionId: "collection-1",
                    collectionName: "Night Arts"
                }
            }
        }
        applyCharacterCompatibilityPatches(parsed)
        expect(characterSchema.parse(parsed)).toMatchObject({
            clan: "",
            homebrewClan: parsed.homebrewClan,
            availableDisciplineNames: ["auspex"]
        })
    })

    it("uses Homebrew clan traits instead of the empty official clan", () => {
        const character = getEmptyCharacter()
        character.homebrewClan = {
            name: "Shadow Flamer",
            summary: "",
            description: "",
            logo: "",
            bane: "Everyone is afraid of your dark aura.",
            compulsion: "Extinguish every source of hope.",
            nativeDisciplines: ["oblivion"],
            excludedPredatorTypes: [],
            excludedMeritsAndFlaws: [],
            homebrewSource: {
                itemId: "clan-1",
                collectionId: "collection-1",
                collectionName: "Night Arts"
            }
        }

        expect(getClanBaneText(character, 2)).toBe("Everyone is afraid of your dark aura.")
        expect(getClanCompulsionText(character)).toBe("Extinguish every source of hope.")
    })
})
