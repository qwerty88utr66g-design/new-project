# Pending verification — 2027 school calendar

**Rule:** Presidential Decree PF-286 sets employment-calendar days and transfers. It does not, by itself, prove which days a particular school will suspend lessons. StudyOS therefore keeps the baseline school-day template until the school/education authority timetable confirms a change. Do not silently convert pending days into holidays.

## Official employment-calendar facts (PF-286)

Presidential Decree PF-286 was adopted on 29.12.2026 and entered into force on 30.12.2026. It sets:

- 10 March 2027 — additional non-working day for all employees.
- 18 May 2027 — additional non-working day for all employees.
- 19 May 2027 — additional non-working day for employees on a six-day workweek.
- 2 January 2027 — additional non-working day for employees on a six-day workweek (outside the user's school-attendance period; the personal winter study plan remains as planned).
- 10 May 2027 — day off transferred from Sunday 9 May.
- 22 May to 19 May transfer — applies to employees on a five-day workweek. It must not be applied automatically to this six-day school timetable.

Official source: https://www.lex.uz/uz/docs/-8705373

## Dates that keep the school template pending confirmation

| Date | Employment-calendar fact | StudyOS treatment until school confirms |
|---|---|---|
| 10.03.2027 | PF-286 additional non-working day for all employees | Keep `school_day`; show `pending_verification`. |
| 10.05.2027 | PF-286 transfer from 9 May | Keep `school_day`; show `pending_verification`. |
| 18.05.2027 | PF-286 additional non-working day for all employees | Keep `school_day`; show `pending_verification`. |
| 19.05.2027 | PF-286 additional non-working day for six-day workweek employees | Keep baseline school template until school confirms. |
| 22.05.2027 | Five-day workweek transfer to 19 May | Not auto-applied to six-day school; keep baseline until school confirms. |

## Religious holidays

- Ramazon Hayit: candidate window 9–10 March; exact religious/public date requires official confirmation. 10 March is independently an employee rest day under PF-286, but this does not determine the school's timetable.
- Qurbon Hayit: candidate window 16–17 May; exact date and any transfer require official confirmation. PF-286 independently specifies 18 May for all employees and 19 May for six-day workweek employees; school timetable remains separate.

## Grade 9 final exams and school events

Candidate window: 25–31 May 2027. Exact dates were not supplied. Keep the applicable baseline rows and the visible pending notice until the school publishes the exam timetable. Do not invent exam dates.

## What to do when confirmation arrives

Use the existing Calendar date-override control. Select the exact confirmed date, choose the appropriate existing day mode, and enter the school's announcement as the reason. If there is no confirmation, leave the canonical baseline unchanged.
