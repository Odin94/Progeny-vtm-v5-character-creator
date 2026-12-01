import type { MessageDescriptor } from "@lingui/core"
import { msg } from "@lingui/core/macro"
import { Character, containsBloodSorcery } from "~/data/Character"
import { canAccessOblivionCeremonies } from "~/data/Ceremonies"

type GeneratorProgressKey =
    | "clan"
    | "attributes"
    | "skills"
    | "generation"
    | "predatorType"
    | "name"
    | "disciplines"
    | "ceremonies"
    | "touchstones"
    | "merits"

export type GeneratorStepId =
    | "clan"
    | "attributes"
    | "skills"
    | "generation"
    | "predator-type"
    | "basics"
    | "disciplines"
    | "rituals"
    | "ceremonies"
    | "touchstones"
    | "merits"
    | "final"

export type GeneratorStep = {
    id: GeneratorStepId
    label: MessageDescriptor
    progressKey?: GeneratorProgressKey
}

const allGeneratorSteps: GeneratorStep[] = [
    { id: "clan", label: msg`Clan`, progressKey: "clan" },
    { id: "attributes", label: msg`Attributes`, progressKey: "attributes" },
    { id: "skills", label: msg`Skills`, progressKey: "skills" },
    { id: "generation", label: msg`Generation`, progressKey: "generation" },
    { id: "predator-type", label: msg`Predator Type`, progressKey: "predatorType" },
    { id: "basics", label: msg`Basics`, progressKey: "name" },
    { id: "disciplines", label: msg`Disciplines`, progressKey: "disciplines" },
    { id: "rituals", label: msg`Rituals` },
    { id: "ceremonies", label: msg`Ceremonies` },
    { id: "touchstones", label: msg`Touchstones`, progressKey: "touchstones" },
    { id: "merits", label: msg`Merits`, progressKey: "merits" },
    { id: "final", label: msg`Final` }
]

export const defaultGeneratorStepId: GeneratorStepId = "clan"

const isStepAvailable = (character: Character, stepId: GeneratorStepId) => {
    if (stepId === "rituals") {
        return containsBloodSorcery(character.disciplines)
    }
    if (stepId === "ceremonies") {
        return canAccessOblivionCeremonies(character)
    }

    return true
}

export const getVisibleGeneratorSteps = (character: Character) =>
    allGeneratorSteps.filter((step) => isStepAvailable(character, step.id))

export const isGeneratorStepId = (value: string): value is GeneratorStepId => {
    return allGeneratorSteps.some((step) => step.id === value)
}

export const normalizeGeneratorStepId = (
    stepId: string | null | undefined,
    character: Character
): GeneratorStepId => {
    if (!stepId || !isGeneratorStepId(stepId)) {
        return defaultGeneratorStepId
    }

    const visibleSteps = getVisibleGeneratorSteps(character)
    const visibleStep = visibleSteps.find((step) => step.id === stepId)
    if (visibleStep) {
        return visibleStep.id
    }

    const desiredIndex = allGeneratorSteps.findIndex((step) => step.id === stepId)
    const nextVisibleStep = allGeneratorSteps
        .slice(desiredIndex + 1)
        .find((step) =>
            visibleSteps.some((visibleStepCandidate) => visibleStepCandidate.id === step.id)
        )

    if (nextVisibleStep) {
        return nextVisibleStep.id
    }

    const previousVisibleStep = [...allGeneratorSteps]
        .reverse()
        .find((step) =>
            visibleSteps.some((visibleStepCandidate) => visibleStepCandidate.id === step.id)
        )

    return previousVisibleStep?.id ?? defaultGeneratorStepId
}

export const getGeneratorStepIndex = (character: Character, stepId: GeneratorStepId) => {
    return getVisibleGeneratorSteps(character).findIndex((step) => step.id === stepId)
}

export const getNextGeneratorStepId = (character: Character, stepId: GeneratorStepId) => {
    const visibleSteps = getVisibleGeneratorSteps(character)
    const currentIndex = visibleSteps.findIndex((step) => step.id === stepId)

    if (currentIndex === -1 || currentIndex === visibleSteps.length - 1) {
        return stepId
    }

    return visibleSteps[currentIndex + 1].id
}
