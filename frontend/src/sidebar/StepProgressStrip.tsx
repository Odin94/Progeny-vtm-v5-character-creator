import { i18n } from "@lingui/core"
import { t } from "@lingui/core/macro"
import { UnstyledButton } from "@mantine/core"
import { IconChevronDown } from "@tabler/icons-react"
import type { Character } from "../data/Character"
import { type GeneratorStepId, getVisibleGeneratorSteps } from "../generator/steps"
import classes from "./AsideBar.module.css"

export const STEP_PROGRESS_STRIP_HEIGHT = 56

type StepProgressStripProps = {
    character: Character
    selectedStep: GeneratorStepId
    stepsOpen: boolean
    onToggleSteps: () => void
}

/**
 * Small-screen counterpart of the stepper: current step + segmented progress. Tapping it opens
 * the full step list drawer.
 */
const StepProgressStrip = ({
    character,
    selectedStep,
    stepsOpen,
    onToggleSteps
}: StepProgressStripProps) => {
    const steps = getVisibleGeneratorSteps(character)
    const activeIndex = steps.findIndex((step) => step.id === selectedStep)
    const current = steps[activeIndex]
    const stepLabel = current ? i18n._(current.label) : ""
    const stepNumber = activeIndex + 1
    const totalSteps = steps.length

    return (
        <UnstyledButton
            className={classes.strip}
            style={{ height: STEP_PROGRESS_STRIP_HEIGHT }}
            data-open={stepsOpen || undefined}
            aria-expanded={stepsOpen}
            aria-label={
                stepsOpen
                    ? t`Step ${stepNumber} of ${totalSteps}: ${stepLabel}. Hide all steps`
                    : t`Step ${stepNumber} of ${totalSteps}: ${stepLabel}. Show all steps`
            }
            onClick={(event) => {
                // The canvas behind closes the drawer on click; keep this toggle self-contained.
                event.stopPropagation()
                onToggleSteps()
            }}
        >
            <span className={classes.stripRow}>
                <span className={classes.stripCount}>
                    {stepNumber} / {totalSteps}
                </span>
                <span className={classes.stripLabel}>{stepLabel}</span>
                <span className={classes.stripAction}>
                    {t`Steps`}
                    <IconChevronDown size={14} className={classes.stripChevron} />
                </span>
            </span>
            <span className={classes.segments} aria-hidden="true">
                {steps.map((step, index) => (
                    <span
                        key={step.id}
                        className={classes.segment}
                        data-state={
                            index < activeIndex
                                ? "complete"
                                : index === activeIndex
                                  ? "current"
                                  : undefined
                        }
                    />
                ))}
            </span>
        </UnstyledButton>
    )
}

export default StepProgressStrip
