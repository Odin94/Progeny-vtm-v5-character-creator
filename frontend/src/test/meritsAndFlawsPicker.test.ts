import { describe, expect, it } from "vitest"
import {
    addMeritFlawExclusions,
    adjustPickedMeritsAndFlawsForPredatorTypeChange,
    getMeritFlawPointCost,
    getMeritFlawDisplayName,
    getPredatorTypeMeritsByName,
    isMeritFlawCoveredByPredatorTypeGrant,
    getResolvedMeritsAndFlaws
} from "~/data/meritsAndFlawsResolution"
import { getBasicTestCharacter } from "./testUtils"

describe("MeritsAndFlawsPicker predator type merits and flaws", () => {
    it("keeps a homebrew Beautiful distinct from the Siren grant even when changing types", () => {
        const character = getBasicTestCharacter()
        character.predatorType = {
            name: "Siren",
            pickedDiscipline: "presence",
            pickedSpecialties: [],
            pickedMeritsAndFlaws: []
        }
        const custom = {
            name: "Beautiful",
            type: "merit" as const,
            level: 1,
            summary: "",
            excludes: [],
            homebrewSource: { collectionId: "custom", collectionName: "Custom", itemId: "looks" }
        }
        character.merits = [custom]
        const grants = getPredatorTypeMeritsByName(character)
        expect(getResolvedMeritsAndFlaws(character).merits).toMatchObject([
            { meritFlaw: custom, isFromPredatorType: false },
            { meritFlaw: { name: "Beautiful", level: 2 }, isFromPredatorType: true }
        ])
        expect(isMeritFlawCoveredByPredatorTypeGrant(custom, grants)).toBe(false)
        expect(getMeritFlawPointCost(custom, grants)).toBe(1)
        expect(
            adjustPickedMeritsAndFlawsForPredatorTypeChange(character, {
                ...character.predatorType,
                name: ""
            }).merits
        ).toEqual([custom])
    })

    it("applies a homebrew grant only to upgrades from the matching collection", () => {
        const character = getBasicTestCharacter()
        const grant = {
            name: "Contacts",
            type: "merit" as const,
            level: 1,
            summary: "",
            excludes: [],
            homebrewSource: { collectionId: "a", collectionName: "A", itemId: "contacts" }
        }
        character.predatorType = {
            name: "",
            pickedDiscipline: "",
            pickedSpecialties: [],
            pickedMeritsAndFlaws: [grant]
        }
        const upgrade = { ...grant, level: 3 }
        const other = {
            ...grant,
            homebrewSource: { ...grant.homebrewSource, collectionId: "b", collectionName: "B" }
        }
        character.merits = [upgrade, other]
        const grants = getPredatorTypeMeritsByName(character)
        expect(grants.has("Contacts")).toBe(false)
        expect(getMeritFlawPointCost(upgrade, grants)).toBe(2)
        expect(getMeritFlawPointCost(other, grants)).toBe(1)
        expect(getResolvedMeritsAndFlaws(character).merits).toMatchObject([
            { meritFlaw: other, isFromPredatorType: false },
            { meritFlaw: upgrade, isUpgradedFromPredatorType: true }
        ])
    })

    it("allows Beautiful to upgrade to full-cost Stunning", () => {
        const character = {
            ...getBasicTestCharacter(),
            predatorType: {
                name: "Siren" as const,
                pickedDiscipline: "presence",
                pickedSpecialties: [],
                pickedMeritsAndFlaws: []
            },
            merits: [
                {
                    name: "Stunning",
                    level: 4,
                    summary: "+2 dice in Social rolls",
                    type: "merit" as const,
                    excludes: ["Beautiful", "Ugly", "Repulsive"]
                }
            ],
            flaws: []
        }
        const exclusionMap = new Map<string, string[]>()
        const beautiful = getPredatorTypeMeritsByName(character).get("Beautiful")!

        addMeritFlawExclusions(exclusionMap, beautiful, true)

        expect(exclusionMap.get("Stunning")).toBeUndefined()
        expect(
            getMeritFlawPointCost(character.merits[0], getPredatorTypeMeritsByName(character))
        ).toBe(4)
    })

    it("keeps Stunning excluded when Beautiful was purchased normally", () => {
        const exclusionMap = new Map<string, string[]>()

        addMeritFlawExclusions(exclusionMap, {
            name: "Beautiful",
            excludes: ["Stunning", "Ugly", "Repulsive"]
        })

        expect(exclusionMap.get("Stunning")).toEqual(["Beautiful"])
    })

    it("recognizes legacy copies of predator type grants as grants", () => {
        const character = {
            ...getBasicTestCharacter(),
            predatorType: {
                name: "Siren" as const,
                pickedDiscipline: "presence",
                pickedSpecialties: [],
                pickedMeritsAndFlaws: []
            },
            merits: [
                {
                    name: "Beautiful",
                    level: 2,
                    summary: "+1 die in Social rolls",
                    type: "merit" as const,
                    excludes: ["Stunning", "Ugly", "Repulsive"]
                }
            ],
            flaws: []
        }
        const exclusionMap = new Map<string, string[]>()
        const beautiful = character.merits[0]

        addMeritFlawExclusions(
            exclusionMap,
            beautiful,
            isMeritFlawCoveredByPredatorTypeGrant(beautiful, getPredatorTypeMeritsByName(character))
        )

        expect(exclusionMap.get("Stunning")).toBeUndefined()
    })

    it("maps selectable Osiris merits and flaws to the catalog picker names", () => {
        const character = {
            ...getBasicTestCharacter(),
            predatorType: {
                name: "Osiris" as const,
                pickedDiscipline: "presence",
                pickedSpecialties: [],
                pickedMeritsAndFlaws: [
                    {
                        name: "Fame",
                        level: 3,
                        summary: "",
                        type: "merit" as const,
                        excludes: []
                    },
                    {
                        name: "Enemies",
                        level: 2,
                        summary: "group of mortals that want to harm you",
                        type: "flaw" as const,
                        excludes: []
                    }
                ]
            },
            merits: [],
            flaws: []
        }

        const predatorTypeMeritsByName = getPredatorTypeMeritsByName(character)

        expect(predatorTypeMeritsByName.get("Fame")).toMatchObject({
            name: "Fame",
            level: 3
        })
        expect(predatorTypeMeritsByName.get("Enemy")).toMatchObject({
            name: "Enemies",
            level: 2
        })
    })

    it("maps automatic predator type plural names to the catalog picker names", () => {
        const character = {
            ...getBasicTestCharacter(),
            predatorType: {
                ...getBasicTestCharacter().predatorType,
                name: "Montero" as const,
                pickedMeritsAndFlaws: []
            }
        }

        expect(getPredatorTypeMeritsByName(character).get("Retainer")).toMatchObject({
            name: "Retainers",
            level: 2
        })
    })

    it("charges only the upgrade delta for predator type merits", () => {
        const character = {
            ...getBasicTestCharacter(),
            predatorType: {
                name: "Osiris" as const,
                pickedDiscipline: "presence",
                pickedSpecialties: [],
                pickedMeritsAndFlaws: [
                    {
                        name: "Fame",
                        level: 3,
                        summary: "",
                        type: "merit" as const,
                        excludes: []
                    }
                ]
            },
            merits: [
                {
                    name: "Fame",
                    level: 5,
                    summary: "1 - a select subculture loves you, 5 - you are well known globally",
                    type: "merit" as const,
                    excludes: []
                }
            ],
            flaws: []
        }

        const predatorTypeMeritsByName = getPredatorTypeMeritsByName(character)

        expect(getMeritFlawPointCost(character.merits[0], predatorTypeMeritsByName)).toBe(2)
        expect(getResolvedMeritsAndFlaws(character).merits).toEqual([
            {
                meritFlaw: character.merits[0],
                isFromPredatorType: true,
                isUpgradedFromPredatorType: true
            }
        ])
    })

    it("adds predator type grants together before applying later upgrades", () => {
        const character = {
            ...getBasicTestCharacter(),
            predatorType: {
                name: "Trapdoor" as const,
                pickedDiscipline: "obfuscate",
                pickedSpecialties: [],
                pickedMeritsAndFlaws: [
                    {
                        name: "Haven",
                        level: 1,
                        summary: "A secure apartment",
                        type: "merit" as const,
                        excludes: ["No Haven"]
                    }
                ]
            },
            merits: [],
            flaws: []
        }

        expect(getResolvedMeritsAndFlaws(character).merits).toEqual([
            {
                meritFlaw: {
                    name: "Haven",
                    level: 2,
                    summary: "Secure Apartment",
                    type: "merit",
                    excludes: ["No Haven"]
                },
                isFromPredatorType: true,
                isUpgradedFromPredatorType: false
            }
        ])
    })

    it("downgrades upgraded merits when changing away from their predator type grant", () => {
        const character = {
            ...getBasicTestCharacter(),
            predatorType: {
                name: "Osiris" as const,
                pickedDiscipline: "presence",
                pickedSpecialties: [],
                pickedMeritsAndFlaws: [
                    {
                        name: "Fame",
                        level: 3,
                        summary: "",
                        type: "merit" as const,
                        excludes: []
                    }
                ]
            },
            merits: [
                {
                    name: "Fame",
                    level: 5,
                    summary: "1 - a select subculture loves you, 5 - you are well known globally",
                    type: "merit" as const,
                    excludes: []
                }
            ],
            flaws: []
        }

        expect(
            adjustPickedMeritsAndFlawsForPredatorTypeChange(character, {
                name: "Sandman",
                pickedDiscipline: "auspex",
                pickedSpecialties: [],
                pickedMeritsAndFlaws: []
            })
        ).toEqual({
            merits: [
                {
                    ...character.merits[0],
                    level: 2
                }
            ],
            flaws: []
        })
    })

    it("removes fully predator-covered picks when that predator type grant is lost", () => {
        const character = {
            ...getBasicTestCharacter(),
            predatorType: {
                name: "Osiris" as const,
                pickedDiscipline: "presence",
                pickedSpecialties: [],
                pickedMeritsAndFlaws: [
                    {
                        name: "Fame",
                        level: 3,
                        summary: "",
                        type: "merit" as const,
                        excludes: []
                    }
                ]
            },
            merits: [
                {
                    name: "Fame",
                    level: 3,
                    summary: "1 - a select subculture loves you",
                    type: "merit" as const,
                    excludes: []
                }
            ],
            flaws: []
        }

        expect(
            adjustPickedMeritsAndFlawsForPredatorTypeChange(character, {
                name: "Sandman",
                pickedDiscipline: "auspex",
                pickedSpecialties: [],
                pickedMeritsAndFlaws: []
            })
        ).toEqual({
            merits: [],
            flaws: []
        })
    })

    it("keeps upgraded merits unchanged when the same predator type grant remains", () => {
        const character = {
            ...getBasicTestCharacter(),
            predatorType: {
                name: "Osiris" as const,
                pickedDiscipline: "presence",
                pickedSpecialties: [],
                pickedMeritsAndFlaws: [
                    {
                        name: "Fame",
                        level: 3,
                        summary: "",
                        type: "merit" as const,
                        excludes: []
                    }
                ]
            },
            merits: [
                {
                    name: "Fame",
                    level: 5,
                    summary: "1 - a select subculture loves you, 5 - you are well known globally",
                    type: "merit" as const,
                    excludes: []
                }
            ],
            flaws: []
        }

        expect(
            adjustPickedMeritsAndFlawsForPredatorTypeChange(character, {
                ...character.predatorType,
                pickedSpecialties: [
                    {
                        skill: "performance",
                        name: "Sermons"
                    }
                ]
            })
        ).toEqual({
            merits: character.merits,
            flaws: []
        })
    })

    it("includes fixed merits and flaws granted by selected loresheet merits", () => {
        const character = {
            ...getBasicTestCharacter(),
            merits: [
                {
                    name: "Hand of the Heresy",
                    level: 2,
                    summary:
                        "Take a total of three dots among Allies, Herd, Mawla or Retainers to represent your role in the city's Heresy group. Also take the Dark Secret (Heresy) flaw.",
                    type: "merit" as const,
                    excludes: []
                }
            ],
            flaws: [],
            predatorType: {
                ...getBasicTestCharacter().predatorType,
                pickedMeritsAndFlaws: []
            }
        }

        const { flaws } = getResolvedMeritsAndFlaws(character)

        expect(flaws).toEqual([
            {
                meritFlaw: {
                    name: "Dark Secret",
                    level: 1,
                    summary: "You are connected to the Cainite Heresy.",
                    excludes: [],
                    type: "flaw",
                    text: "Heresy"
                },
                isFromPredatorType: false,
                isUpgradedFromPredatorType: false,
                isFromLoresheet: true,
                isUpgradedFromLoresheet: false
            }
        ])
        expect(getMeritFlawDisplayName(flaws[0].meritFlaw)).toBe("Dark Secret (Heresy)")
    })
})
