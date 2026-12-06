import { Text, Textarea, Tooltip } from "@mantine/core"
import type { MouseEvent, ReactNode } from "react"
import { disciplines, Power } from "~/data/Disciplines"
import { Character } from "~/data/Character"
import { getValueForKey } from "~/generator/utils"
import { attributesKeySchema } from "~/data/Attributes"
import { skillsKeySchema } from "~/data/Skills"
import { useCharacterSheetStore, type SelectedDicePool } from "../stores/characterSheetStore"
import { useDiceRollModalStore } from "../stores/diceRollModalStore"
import classes from "../sheet.module.css"
import HomebrewBadge from "~/components/HomebrewBadge"

type DisciplinePowerCardProps = {
    power: Power
    primaryColor: string
    onClick?: () => void
    inModal: boolean
    actions?: ReactNode
    character?: Character
    disabled?: boolean
    disabledTooltip?: string | null
    onDisabledClick?: () => void
    customText?: string
    onCustomTextChange?: (value: string) => void
    isEditingCustomText?: boolean
    onFinishCustomTextEditing?: () => void
    onContextMenu?: (event: MouseEvent<HTMLDivElement>) => void
}

export const calculateDicePoolValues = (
    dicePoolString: string,
    character: Character
): string | null => {
    if (!dicePoolString || dicePoolString.trim() === "" || dicePoolString === "-") {
        return null
    }

    const components = dicePoolString.split("+").map((comp) => comp.trim())

    const values: number[] = []

    for (const component of components) {
        const alternatives = component.split("/").map((alt) => alt.trim())

        if (alternatives.length === 1) {
            const value = getValueForKey(alternatives[0].toLowerCase(), character)
            values.push(value)
        } else {
            let bestValue = getValueForKey(alternatives[0].toLowerCase(), character)
            for (let i = 1; i < alternatives.length; i++) {
                const value = getValueForKey(alternatives[i].toLowerCase(), character)
                if (value > bestValue) {
                    bestValue = value
                }
            }
            values.push(bestValue)
        }
    }

    return values.join(" + ")
}

const ROUSE_DROP_PATH = "M9 1.2C9 1.2 1.6 9.6 1.6 14.6a7.4 7.4 0 0 0 14.8 0C16.4 9.6 9 1.2 9 1.2Z"

/** Rouse cost as blood drops ("Free" when it costs nothing). */
export const RouseCost = ({ count }: { count: number }) => (
    <span
        className={classes.rouse}
        aria-label={count > 0 ? `${count} rouse check${count === 1 ? "" : "s"}` : "No rouse check"}
    >
        {count > 0 ? (
            <>
                {Array.from({ length: count }, (_, index) => (
                    <svg key={index} className={classes.rouseDrop} viewBox="0 0 18 23">
                        <path d={ROUSE_DROP_PATH} fill="currentColor" />
                    </svg>
                ))}
                <span>Rouse</span>
            </>
        ) : (
            <span>Free</span>
        )}
    </span>
)

export const resolveDicePool = (text: string, character: Character): SelectedDicePool | null => {
    const pool: SelectedDicePool = {
        attribute: null,
        secondAttribute: null,
        skill: null,
        discipline: null,
        selectedSpecialties: [],
        bloodSurge: false,
        selectedDisciplinePowers: [],
        selectedMeritFlaws: []
    }
    const disciplineNames = new Set([
        ...Object.keys(disciplines),
        ...character.disciplines.map((power) => power.discipline.toLowerCase()),
        ...Object.values(character.customDisciplines).map((discipline) =>
            discipline.name.toLowerCase()
        )
    ])
    for (const component of text.split("+")) {
        const alternatives = component.split("/").map((part) => part.trim().toLowerCase())
        if (
            alternatives.some(
                (name) =>
                    !attributesKeySchema.safeParse(name).success &&
                    !skillsKeySchema.safeParse(name).success &&
                    !disciplineNames.has(name)
            )
        )
            return null
        const name = alternatives.reduce((best, candidate) =>
            getValueForKey(candidate, character) > getValueForKey(best, character)
                ? candidate
                : best
        )
        const attribute = attributesKeySchema.safeParse(name)
        const skill = skillsKeySchema.safeParse(name)
        if (attribute.success) {
            if (!pool.attribute) pool.attribute = attribute.data
            else if (!pool.secondAttribute && !pool.skill && !pool.discipline)
                pool.secondAttribute = attribute.data
            else return null
        } else if (skill.success) {
            if (pool.skill || pool.discipline || pool.secondAttribute) return null
            pool.skill = skill.data
        } else {
            if (pool.skill || pool.discipline || pool.secondAttribute) return null
            pool.discipline = name
        }
    }
    return pool
}

export const DicePool = ({
    dicePool,
    character,
    interactive = true
}: {
    dicePool: string
    character?: Character
    interactive?: boolean
}) => {
    const values = character ? calculateDicePoolValues(dicePool, character) : null
    const pool = character && interactive ? resolveDicePool(dicePool, character) : null
    const content = pool ? (
        <button
            type="button"
            className={classes.dicePool}
            data-roll
            aria-label={`Roll ${dicePool}`}
            onClick={(event) => {
                event.stopPropagation()
                useCharacterSheetStore.getState().setSelectedDicePool(pool)
                useDiceRollModalStore.getState().openSelectedPool()
            }}
        >
            {dicePool}
        </button>
    ) : (
        <span className={classes.dicePool} data-help={values ? true : undefined}>
            {dicePool}
        </span>
    )
    return values ? (
        <Tooltip label={values} withArrow>
            {content}
        </Tooltip>
    ) : (
        content
    )
}

const DisciplinePowerCard = ({
    power,
    onClick,
    inModal,
    actions,
    character,
    disabled = false,
    disabledTooltip,
    onDisabledClick,
    customText = "",
    onCustomTextChange,
    isEditingCustomText = false,
    onFinishCustomTextEditing,
    onContextMenu
}: DisciplinePowerCardProps) => {
    const hasDicePool = !!power.dicePool && power.dicePool !== "-"
    const card = (
        <div
            className={`${classes.card} ${classes.powerCard}`}
            data-sheet-power={power.name}
            data-in-modal={inModal || undefined}
            data-disabled={(inModal && disabled) || undefined}
            data-actionable={onContextMenu ? true : undefined}
            onClick={inModal ? (disabled ? onDisabledClick : onClick) : undefined}
            onContextMenu={onContextMenu}
        >
            <div className={classes.cardHead}>
                <span className={classes.powerLevel} aria-label={`Level ${power.level}`}>
                    {power.level}
                </span>
                <p className={classes.cardTitle}>{power.name}</p>
                {actions ? <div className={classes.cardActions}>{actions}</div> : null}
            </div>
            {power.homebrewSource ? <HomebrewBadge source={power.homebrewSource} /> : null}
            {power.summary ? (
                <Text component="p" className={classes.cardBody} lineClamp={4}>
                    {power.summary.charAt(0).toUpperCase() + power.summary.slice(1)}
                </Text>
            ) : null}
            {onCustomTextChange && isEditingCustomText ? (
                <Textarea
                    aria-label={`${power.name} custom note`}
                    value={customText}
                    onChange={(event) => onCustomTextChange(event.currentTarget.value)}
                    placeholder="Add a custom note..."
                    minRows={2}
                    size="xs"
                    autoFocus
                    onBlur={onFinishCustomTextEditing}
                    onContextMenu={(event) => event.stopPropagation()}
                    onKeyDown={(event) => {
                        if (event.key === "Escape" || (event.key === "Enter" && !event.shiftKey)) {
                            event.preventDefault()
                            onFinishCustomTextEditing?.()
                        }
                    }}
                />
            ) : customText ? (
                <p className={classes.cardNote}>{customText}</p>
            ) : null}
            {power.requiredTime || power.ingredients ? (
                <div className={classes.cardMeta}>
                    {power.requiredTime ? (
                        <span>
                            <strong>Time</strong> {power.requiredTime}
                        </span>
                    ) : null}
                    {power.ingredients ? (
                        <span>
                            <strong>Ingredients</strong> {power.ingredients}
                        </span>
                    ) : null}
                </div>
            ) : null}
            <div className={classes.cardFoot}>
                {hasDicePool ? (
                    <DicePool
                        dicePool={power.dicePool}
                        character={character}
                        interactive={!inModal}
                    />
                ) : (
                    <span />
                )}
                <RouseCost count={power.rouseChecks} />
            </div>
        </div>
    )

    if (inModal && disabled && disabledTooltip) {
        return (
            <Tooltip label={disabledTooltip} withArrow>
                <div style={{ width: "100%" }}>{card}</div>
            </Tooltip>
        )
    }

    return card
}

export default DisciplinePowerCard
