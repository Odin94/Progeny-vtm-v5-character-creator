import type { Character, MeritFlaw } from "./Character"
import { getLoresheetBonusMeritsAndFlaws } from "./loresheetBonuses"
import { getCharacterPredatorType } from "~/data/predatorTypeOptions"
import { getMeritFlawIdentity } from "~/utils/homebrewOptions"

export type ResolvedMeritFlaw = {
    meritFlaw: MeritFlaw
    isFromPredatorType: boolean
    isUpgradedFromPredatorType: boolean
    isFromLoresheet?: boolean
    isUpgradedFromLoresheet?: boolean
}

const predatorTypeMeritFlawCatalogNameAliases = new Map<string, string>([
    ["Contact", "Contacts"],
    ["Enemies", "Enemy"],
    ["Prey Exclusion (another scene)", "Prey Exclusion"],
    ["Retainers", "Retainer"]
])

// Looks is represented in the catalog as two named merits, but Stunning is the
// higher tier of Beautiful. A Beautiful grant may be upgraded to Stunning;
// purchased Beautiful remains mutually exclusive with it.
export const isMeritFlawUpgrade = (currentName: string, nextName: string) =>
    currentName === "Beautiful" && nextName === "Stunning"

export const addMeritFlawExclusions = (
    exclusionMap: Map<string, string[]>,
    meritFlaw: Pick<MeritFlaw, "name" | "excludes">,
    allowsLooksUpgrade = false,
    label = meritFlaw.name
) => {
    meritFlaw.excludes.forEach((excludedName) => {
        if (allowsLooksUpgrade && isMeritFlawUpgrade(meritFlaw.name, excludedName)) return

        if (!exclusionMap.has(excludedName)) {
            exclusionMap.set(excludedName, [])
        }
        exclusionMap.get(excludedName)?.push(label)
    })
}

export const getCatalogMeritFlawName = (name: string) =>
    predatorTypeMeritFlawCatalogNameAliases.get(name) ?? name

// Catalog aliases apply only to official items. A homebrew item can share their name.
const getGrantKey = (item: Pick<MeritFlaw, "name" | "type" | "homebrewSource">) =>
    item.homebrewSource ? getMeritFlawIdentity(item, item.type) : getCatalogMeritFlawName(item.name)

export const isMeritFlawCoveredByPredatorTypeGrant = (
    meritFlaw: MeritFlaw,
    predatorTypeMeritsByName: Map<string, MeritFlaw>
) => {
    const predatorTypeMeritFlaw = predatorTypeMeritsByName.get(getGrantKey(meritFlaw))
    return (
        predatorTypeMeritFlaw?.type === meritFlaw.type &&
        predatorTypeMeritFlaw.level >= meritFlaw.level
    )
}

const getMeritFlawKey = (meritFlaw: Pick<MeritFlaw, "name" | "type" | "homebrewSource" | "text">) =>
    `${meritFlaw.type}:${getGrantKey(meritFlaw)}:${meritFlaw.text ?? ""}`

export const getMeritFlawDisplayName = (
    meritFlaw: Pick<MeritFlaw, "name" | "text" | "homebrewSource">
): string =>
    meritFlaw.text && !meritFlaw.homebrewSource
        ? `${meritFlaw.name} (${meritFlaw.text})`
        : meritFlaw.name

const mergeMeritFlawDetails = (base: MeritFlaw, incoming: MeritFlaw): MeritFlaw => ({
    ...base,
    level: base.level + incoming.level,
    summary: base.summary || incoming.summary,
    excludes: Array.from(new Set([...base.excludes, ...incoming.excludes]))
})

const mergeDuplicateMeritFlawDetails = (base: MeritFlaw, incoming: MeritFlaw): MeritFlaw => ({
    ...(incoming.level > base.level ? incoming : base),
    level: Math.max(base.level, incoming.level),
    excludes: Array.from(new Set([...base.excludes, ...incoming.excludes]))
})

export const getPredatorTypeMeritsByName = (character: Character): Map<string, MeritFlaw> => {
    const predatorType = getCharacterPredatorType(character)
    const pickedPredatorTypeMeritsAndFlaws = character.predatorType?.pickedMeritsAndFlaws ?? []
    const selectableKeys = new Set(
        predatorType?.selectableMeritsAndFlaws.flatMap(({ options }) =>
            options.map((option) => getMeritFlawKey(option))
        ) ?? []
    )

    const byKey = new Map<string, MeritFlaw>()

    predatorType?.meritsAndFlaws.forEach((meritFlaw) => {
        const key = getMeritFlawKey(meritFlaw)
        const existing = byKey.get(key)
        byKey.set(key, existing ? mergeMeritFlawDetails(existing, meritFlaw) : { ...meritFlaw })
    })

    pickedPredatorTypeMeritsAndFlaws.forEach((meritFlaw) => {
        const key = getMeritFlawKey(meritFlaw)
        const existing = byKey.get(key)
        if (!existing) {
            byKey.set(key, { ...meritFlaw })
            return
        }

        byKey.set(
            key,
            selectableKeys.has(key)
                ? mergeMeritFlawDetails(existing, meritFlaw)
                : mergeDuplicateMeritFlawDetails(existing, meritFlaw)
        )
    })

    const byName = new Map<string, MeritFlaw>()
    byKey.forEach((meritFlaw) => {
        if (!meritFlaw.homebrewSource) byName.set(meritFlaw.name, meritFlaw)
        byName.set(getGrantKey(meritFlaw), meritFlaw)
    })

    return byName
}

export const getMeritFlawPointCost = (
    meritFlaw: MeritFlaw,
    predatorTypeMeritsByName: Map<string, MeritFlaw>
): number => {
    const predatorTypeMeritFlaw = predatorTypeMeritsByName.get(getGrantKey(meritFlaw))
    return Math.max(0, meritFlaw.level - (predatorTypeMeritFlaw?.level ?? 0))
}

export const adjustPickedMeritsAndFlawsForPredatorTypeChange = (
    character: Character,
    nextPredatorType: Character["predatorType"]
): Pick<Character, "merits" | "flaws"> => {
    const previousPredatorTypeMeritsByName = getPredatorTypeMeritsByName(character)
    const nextPredatorTypeMeritsByName = getPredatorTypeMeritsByName({
        ...character,
        predatorType: nextPredatorType
    })

    const adjustMeritFlaw = (meritFlaw: MeritFlaw): MeritFlaw | null => {
        const key = getGrantKey(meritFlaw)
        const previousPredatorTypeMeritFlaw = previousPredatorTypeMeritsByName.get(key)
        if (!previousPredatorTypeMeritFlaw || previousPredatorTypeMeritFlaw.type !== meritFlaw.type)
            return meritFlaw

        const nextPredatorTypeMeritFlaw = nextPredatorTypeMeritsByName.get(key)
        if (
            nextPredatorTypeMeritFlaw?.type === meritFlaw.type &&
            nextPredatorTypeMeritFlaw.level === previousPredatorTypeMeritFlaw.level
        ) {
            return meritFlaw
        }

        const nextLevel = meritFlaw.level - previousPredatorTypeMeritFlaw.level
        if (nextLevel <= 0) return null

        return {
            ...meritFlaw,
            level: nextLevel
        }
    }

    return {
        merits: character.merits.map(adjustMeritFlaw).filter((meritFlaw) => meritFlaw !== null),
        flaws: character.flaws.map(adjustMeritFlaw).filter((meritFlaw) => meritFlaw !== null)
    }
}

export const getResolvedMeritFlawList = (character: Character): ResolvedMeritFlaw[] => {
    const predatorTypeMeritsByName = getPredatorTypeMeritsByName(character)
    const loresheetMeritsAndFlaws = getLoresheetBonusMeritsAndFlaws(character)
    const regularItems = [...(character.merits ?? []), ...(character.flaws ?? [])]
    const regularByKey = new Map<string, MeritFlaw>()

    regularItems.forEach((meritFlaw) => {
        const key = getMeritFlawKey(meritFlaw)
        const existing = regularByKey.get(key)
        if (!existing || meritFlaw.level > existing.level) {
            regularByKey.set(key, meritFlaw)
        }
    })

    const regularOnlyItems: ResolvedMeritFlaw[] = []
    const bonusItems: ResolvedMeritFlaw[] = []
    const bonusItemsByKey = new Map<
        string,
        {
            meritFlaw: MeritFlaw
            isFromPredatorType: boolean
            isFromLoresheet: boolean
        }
    >()

    predatorTypeMeritsByName.forEach((predatorTypeMeritFlaw) => {
        const key = getMeritFlawKey(predatorTypeMeritFlaw)
        const existing = bonusItemsByKey.get(key)
        bonusItemsByKey.set(key, {
            meritFlaw: existing
                ? mergeDuplicateMeritFlawDetails(existing.meritFlaw, predatorTypeMeritFlaw)
                : predatorTypeMeritFlaw,
            isFromPredatorType: true,
            isFromLoresheet: existing?.isFromLoresheet ?? false
        })
    })

    loresheetMeritsAndFlaws.forEach((loresheetMeritFlaw) => {
        const key = getMeritFlawKey(loresheetMeritFlaw)
        const existing = bonusItemsByKey.get(key)
        bonusItemsByKey.set(key, {
            meritFlaw: existing
                ? mergeDuplicateMeritFlawDetails(existing.meritFlaw, loresheetMeritFlaw)
                : loresheetMeritFlaw,
            isFromPredatorType: existing?.isFromPredatorType ?? false,
            isFromLoresheet: true
        })
    })

    bonusItemsByKey.forEach(
        ({ meritFlaw: bonusMeritFlaw, isFromPredatorType, isFromLoresheet }) => {
            const key = getMeritFlawKey(bonusMeritFlaw)

            const regularItem = regularByKey.get(key)
            if (!regularItem) {
                bonusItems.push({
                    meritFlaw: bonusMeritFlaw,
                    isFromPredatorType,
                    isUpgradedFromPredatorType: false,
                    ...(isFromLoresheet
                        ? { isFromLoresheet: true, isUpgradedFromLoresheet: false }
                        : {})
                })
                return
            }

            const effectiveLevel = Math.max(bonusMeritFlaw.level, regularItem.level)
            bonusItems.push({
                meritFlaw: {
                    ...(regularItem.level >= bonusMeritFlaw.level ? regularItem : bonusMeritFlaw),
                    level: effectiveLevel,
                    excludes: Array.from(
                        new Set([...bonusMeritFlaw.excludes, ...regularItem.excludes])
                    )
                },
                isFromPredatorType,
                isUpgradedFromPredatorType: isFromPredatorType
                    ? regularItem.level > bonusMeritFlaw.level
                    : false,
                ...(isFromLoresheet
                    ? {
                          isFromLoresheet: true,
                          isUpgradedFromLoresheet: regularItem.level > bonusMeritFlaw.level
                      }
                    : {})
            })
        }
    )

    regularItems.forEach((meritFlaw) => {
        if (bonusItemsByKey.has(getMeritFlawKey(meritFlaw))) return
        regularOnlyItems.push({
            meritFlaw,
            isFromPredatorType: false,
            isUpgradedFromPredatorType: false
        })
    })

    const resolvedItems = [...regularOnlyItems, ...bonusItems]

    return resolvedItems
}

export const getResolvedMeritsAndFlaws = (
    character: Character
): {
    merits: ResolvedMeritFlaw[]
    flaws: ResolvedMeritFlaw[]
} => {
    const resolvedItems = getResolvedMeritFlawList(character)
    return {
        merits: resolvedItems.filter(({ meritFlaw }) => meritFlaw.type === "merit"),
        flaws: resolvedItems.filter(({ meritFlaw }) => meritFlaw.type === "flaw")
    }
}
