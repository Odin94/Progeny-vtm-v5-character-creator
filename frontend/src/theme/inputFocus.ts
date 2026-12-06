import { Input, InputProps, MantineTheme, parseThemeColor } from "@mantine/core"

const getFocusBorderColor = (theme: MantineTheme, color: unknown) => {
    const defaultColor = "var(--pg-surface-focus, var(--mantine-primary-color-filled))"
    if (typeof color !== "string") return defaultColor

    try {
        const parsed = parseThemeColor({ color, theme })
        return parsed.variable ? `var(${parsed.variable})` : parsed.value
    } catch {
        return defaultColor
    }
}

export const inputFocusTheme = {
    Input: Input.extend({
        styles: (theme, props: InputProps) => ({
            wrapper: {
                "--input-bd-focus": getFocusBorderColor(
                    theme,
                    (props as InputProps & { color?: unknown }).color
                )
            } as React.CSSProperties
        })
    })
}
