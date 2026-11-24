import React, { useEffect, useRef, useState } from 'react'
import { HDate, gematriya } from '@hebcal/core'
import './HebrewCalendar.css'

const WEEKDAYS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש']

const toDateKey = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()

const toHebrewMonth = (date) => {
    const hebrewDate = new HDate(date)
    return new HDate(1, hebrewDate.getMonth(), hebrewDate.getFullYear())
}

const getMonthLabel = (date) => new HDate(1, date.getMonth(), date.getFullYear())
    .render('he-x-NoNikud', false)
    .replace(/^\d+\s*/, '')

const getHebrewYearLabel = (year) => gematriya(year)

const getValueDates = (value) => {
    if (value instanceof Date) return [value]
    return Array.isArray(value) ? value.filter((date) => date instanceof Date) : []
}

/**
 * המרת אובייקט Date למחרוזת תאריך עברי (למשל: י״ד כסלו תשפ״ז)
 */
export const formatToHebrewDate = (date) => {
    if (!date || !(date instanceof Date) || isNaN(date.getTime())) return ''
    try {
        const hd = new HDate(date)
        return hd.renderGematriya(true)
    } catch {
        return ''
    }
}

/**
 * המרת תאריך (יחיד או מערך/טווח תאריכים) למחרוזת תצוגה עברית
 */
export const formatHebrewValue = (val) => {
    if (!val) return ''
    if (Array.isArray(val)) {
        const [start, end] = val
        if (start && end) {
            return `${formatToHebrewDate(start)} - ${formatToHebrewDate(end)}`
        }
        if (start) {
            return formatToHebrewDate(start)
        }
        return ''
    }
    if (val instanceof Date) {
        return formatToHebrewDate(val)
    }
    return ''
}

/**
 * קומפוננטת HebrewCalendar
 * עוטפת את PrimeReact Calendar, שומרת על תאריכי Date מקוריים
 * ומציגה לוח שנה עם ימים באותיות עבריות ותצוגה עברית בשדה הקלט.
 */
const HebrewCalendar = ({
    value,
    onChange,
    selectionMode = 'single',
    placeholder,
    className = '',
    style = {},
    panelClassName = '',
    panelStyle = {},
    showIcon = false,
    readOnlyInput = false,
    maxDate,
    minDate,
    disabledDates = [],
    disabledDays = [],
    inputId,
    inputStyle = {},
    inputClassName = '',
    name,
    disabled = false,
    required = false,
    ariaLabel,
    ariaLabelledBy,
    onShow,
    onHide,
    viewDate,
    onViewDateChange,
    tabIndex,
}) => {
    const rootRef = useRef(null)
    const [hoverDate, setHoverDate] = useState(null)
    const [visible, setVisible] = useState(false)
    const selectedDates = getValueDates(value)
    const initialDate = selectedDates[0] || viewDate || new Date()
    const [activeMonth, setActiveMonth] = useState(() => toHebrewMonth(initialDate))
    const rangeStart = selectionMode === 'range' && Array.isArray(value) && value[0] && !value[1]
        ? toDateKey(value[0])
        : null

    useEffect(() => {
        const selected = getValueDates(value)[0] || viewDate
        if (selected) setActiveMonth(toHebrewMonth(selected))
    }, [value, viewDate])

    useEffect(() => {
        if (!visible) return undefined
        const handlePointerDown = (event) => {
            if (!rootRef.current?.contains(event.target)) {
                setVisible(false)
                setHoverDate(null)
                onHide?.()
            }
        }
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                setVisible(false)
                setHoverDate(null)
                onHide?.()
            }
        }
        document.addEventListener('mousedown', handlePointerDown)
        document.addEventListener('keydown', handleKeyDown)
        return () => {
            document.removeEventListener('mousedown', handlePointerDown)
            document.removeEventListener('keydown', handleKeyDown)
        }
    }, [visible, onHide])

    const openCalendar = () => {
        if (disabled || visible) return
        setVisible(true)
        onShow?.()
    }

    const changeMonth = (amount) => {
        const nextMonth = activeMonth.add(amount, 'month')
        setActiveMonth(nextMonth)
        onViewDateChange?.({ originalEvent: null, value: new HDate(1, nextMonth.getMonth(), nextMonth.getFullYear()).greg() })
    }

    const isDisabled = (date) => {
        const dateKey = toDateKey(date)
        return (minDate && dateKey < toDateKey(minDate)) ||
            (maxDate && dateKey > toDateKey(maxDate)) ||
            disabledDays.includes(date.getDay()) ||
            disabledDates.some((disabledDate) => toDateKey(disabledDate) === dateKey)
    }

    const handleSelect = (date, originalEvent) => {
        if (isDisabled(date)) return

        let nextValue = date
        if (selectionMode === 'range') {
            const [start, end] = Array.isArray(value) ? value : []
            if (!start || end) {
                nextValue = [date, null]
            } else if (toDateKey(date) < toDateKey(start)) {
                nextValue = [date, null]
            } else {
                nextValue = [start, date]
                setVisible(false)
                onHide?.()
            }
        } else if (selectionMode === 'multiple') {
            const dates = Array.isArray(value) ? value : []
            const exists = dates.some((selected) => toDateKey(selected) === toDateKey(date))
            nextValue = exists
                ? dates.filter((selected) => toDateKey(selected) !== toDateKey(date))
                : [...dates, date]
        } else {
            setVisible(false)
            onHide?.()
        }

        setHoverDate(null)
        onChange?.({ originalEvent, value: nextValue })
    }

    const firstDay = new HDate(1, activeMonth.getMonth(), activeMonth.getFullYear())
    const dayCount = firstDay.daysInMonth()
    const todayKey = toDateKey(new Date())
    const monthDays = Array.from({ length: dayCount }, (_, index) => {
        const date = new HDate(index + 1, activeMonth.getMonth(), activeMonth.getFullYear()).greg()
        const dateKey = toDateKey(date)
        const selected = selectedDates.some((selectedDate) => toDateKey(selectedDate) === dateKey)
        const range = selectionMode === 'range' && Array.isArray(value) && value[0] && value[1]
            ? dateKey >= toDateKey(value[0]) && dateKey <= toDateKey(value[1])
            : false
        const preview = rangeStart !== null && hoverDate !== null &&
            dateKey >= Math.min(rangeStart, hoverDate) && dateKey <= Math.max(rangeStart, hoverDate)
        const selectedRangeEdge = range && (dateKey === toDateKey(value[0]) || dateKey === toDateKey(value[1]))
        return { date, dateKey, day: index + 1, selected, range, preview, selectedRangeEdge, disabled: isDisabled(date) }
    })

    return (
        <span ref={rootRef} className={`p-calendar p-component p-inputwrapper hebrew-calendar${showIcon ? ' p-calendar-w-btn p-calendar-w-btn-right' : ''} ${className}`.trim()} style={{ direction: 'rtl', ...style }}>
            <input
                id={inputId}
                name={name}
                type="text"
                className={`p-inputtext p-component${inputClassName ? ` ${inputClassName}` : ''}`}
                value={formatHebrewValue(value)}
                placeholder={placeholder || (selectionMode === 'range' ? 'טווח תאריכים' : 'תאריך')}
                readOnly={readOnlyInput || true}
                disabled={disabled}
                required={required}
                aria-label={ariaLabel}
                aria-labelledby={ariaLabelledBy}
                aria-haspopup="dialog"
                tabIndex={tabIndex}
                onClick={openCalendar}
                onFocus={openCalendar}
                style={inputStyle}
            />
            {showIcon && (
                <button type="button" className="p-button p-component p-datepicker-trigger p-button-icon-only" onClick={openCalendar} disabled={disabled} aria-label="פתיחת לוח שנה">
                    <i className="pi pi-calendar" aria-hidden="true" />
                </button>
            )}
            {visible && (
                <div className={`p-datepicker p-component hebrew-calendar-panel ${panelClassName}`.trim()} role="dialog" aria-label="בחירת תאריך" style={panelStyle}>
                    <div className="p-datepicker-header hebrew-calendar-header">
                        <button type="button" className="p-datepicker-prev p-link" aria-label="חודש קודם" onClick={() => changeMonth(-1)}>
                            <i className="pi pi-chevron-right" aria-hidden="true" />
                        </button>
                        <div className="p-datepicker-title">
                            <span className="hebrew-calendar-month-title">{getMonthLabel(activeMonth)}</span>
                            <span className="hebrew-calendar-year-title">{getHebrewYearLabel(activeMonth.getFullYear())}</span>
                        </div>
                        <button type="button" className="p-datepicker-next p-link" aria-label="חודש הבא" onClick={() => changeMonth(1)}>
                            <i className="pi pi-chevron-left" aria-hidden="true" />
                        </button>
                    </div>
                    <div className="p-datepicker-calendar-container">
                        <div className="hebrew-calendar-grid hebrew-calendar-weekdays" role="row">
                            {WEEKDAYS.map((day, index) => <span key={day} role="columnheader" aria-label={['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'][index]}>{day}</span>)}
                        </div>
                        <div className="hebrew-calendar-grid hebrew-calendar-days" role="grid">
                            {Array.from({ length: firstDay.getDay() }, (_, index) => <span key={`empty-${index}`} aria-hidden="true" />)}
                            {monthDays.map(({ date, dateKey, day, selected, range, preview, selectedRangeEdge, disabled: dayDisabled }) => (
                                <button
                                    key={day}
                                    type="button"
                                    role="gridcell"
                                    className={`hebrew-calendar-day${selected || selectedRangeEdge ? ' p-highlight' : ''}${range || preview ? ' hebrew-calendar-in-range' : ''}${dateKey === todayKey ? ' p-today' : ''}`}
                                    aria-label={formatToHebrewDate(date)}
                                    aria-selected={selected || range}
                                    disabled={dayDisabled}
                                    onMouseEnter={() => setHoverDate(rangeStart !== null && !dayDisabled ? dateKey : null)}
                                    onMouseLeave={() => setHoverDate(null)}
                                    onClick={(event) => handleSelect(date, event)}
                                >
                                    {gematriya(day)}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </span>
    )
}

export default HebrewCalendar
