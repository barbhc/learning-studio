# Cornell Math Explorer's Club: Tips for Mental Computations

Math Explorer's Club, Department of Mathematics, Cornell University, Winter 2009 (pages by
Blanco). Six lessons and an introduction.
https://pi.math.cornell.edu/%7Emec/Winter2009/Blanco/index.html
Read in full: the introduction and Lessons 1 to 4 on 3 December 2026, Lessons 5 (calendar) and 6
(guessing a number and other tricks) on 4 December 2026.
The pages contain some arithmetic slips (for example in the division, calendar and guessing pages), so every number used
in a lesson is checked by hand. Paraphrased; short phrases in quotation marks are the page's words.

## intro
The lessons show ways to compute fast, with activities on why the tricks work, using the decimal
expansion of a number (246 is 2 × 100 + 4 × 10 + 6). The references named are Secrets of Mental
Math by Benjamin and Shermer, Short-cut Math by Gerard W. Kelly, Speed Mathematics by Bill
Handley, and Mathematical Recreations by Maurice Kraitchik.
https://pi.math.cornell.edu/%7Emec/Winter2009/Blanco/index.html

## addition-left-to-right
We normally add from right to left, carrying digits; for mental work, starting from the left can
be more useful. 45 + 32 is 45 + 30 + 2: 75, then 77. The page suggests trying to "see" the running
totals (45, 75, 77) rather than repeating every step to yourself. 37 + 58 is 37 + 50 + 8: 87, then
95. For 415 + 1932, add the smaller number to the larger: 1932 + 400 = 2332, + 10 = 2342, + 5 = 2347.
https://pi.math.cornell.edu/%7Emec/Winter2009/Blanco/addition.html

## addition-round
To add 9, add 10 and subtract 1; to add 8, add 10 and subtract 2. This helps with numbers ending
in a large digit such as 7, 8 or 9. 43 + 8 is 43 + 10 − 2 = 51. To add 37, add 40 and subtract 3;
413 + 28 is 413 + 30 − 2 = 441.

## addition-activity
Practice sums given: 35 + 46, 129 + 89, 395 + 207, 9345 + 3245, 1830 + 855.

## casting-out-nines
The remainder of a whole number divided by 9 equals the sum of its digits, taken modulo 9
(67 = 9 × 7 + 4, and 6 + 7 = 13, which leaves 4). To check a sum, compare the digit-sum remainders
of the parts with that of the answer. Passing the check is not proof the answer is right, but
failing it shows for certain there is a mistake.

## subtraction-left-to-right
Subtraction can also go from left to right: 92 − 36 is 92 − 30 = 62, then 62 − 6 = 56.
https://pi.math.cornell.edu/%7Emec/Winter2009/Blanco/subtraction.html

## subtraction-round
To subtract a number ending in 7, 8 or 9, subtract the next multiple of 10 above it and add back
the difference: to subtract 48, subtract 50 and add 2.

## multiply-by-11
For a two-digit number ab, ab × 11 has first digit a, middle digit a + b and last digit b when
a + b is 9 or less (36 × 11 = 396). When a + b is 10 or more, carry 1 into the first digit
(93 × 11 = 1023).
https://pi.math.cornell.edu/%7Emec/Winter2009/Blanco/multiplication.html

## same-first-digit
Two two-digit numbers with the same first digit whose last digits add to 10: multiply the first
digit by one more than itself, then write the product of the last digits after it
(34 × 36 = 1224; 45 × 45 = 2025). Squaring a number ending in 5 is a special case (15 × 15 = 225).

## squaring
To square a, choose c so that a + c or a − c is easy, then a² = (a + c)(a − c) + c².
108² = 116 × 100 + 8² = 11664.

## division-fractions
Dividing by 25 is multiplying by 4 and dividing by 100, since 25 = 100 ÷ 4; dividing by 5 is
multiplying by 2 and dividing by 10.
https://pi.math.cornell.edu/%7Emec/Winter2009/Blanco/division.html

## calendar
Lesson 5, Calendar computations (read 4 December 2026).
https://pi.math.cornell.edu/%7Emec/Winter2009/Blanco/calendar.html
A procedure for the day of the week of any date in the 21st century, using arithmetic modulo 7.
Day codes: Monday 1, Tuesday 2, Wednesday 3, Thursday 4, Friday 5, Saturday 6, Sunday 0. Month
codes: January 6 (5 in a leap year), February 2 (1 in a leap year), March 2, April 5, May 0, June 3,
July 5, August 1, September 4, October 6, November 2, December 4, with memory hooks (Winter has 6
letters; May as "May-0"; August starts with A; Fall, 4 letters, starts in September; elections on
Tuesday in November). Year codes 2000 to 2010: 0, 1, 2, 3, 5, 6, 0, 1, 3, 4, 5; each is the one
before plus 1, or plus 2 after a leap day, modulo 7. The day is month code + date + year code,
modulo 7: March 3, 2010 is 2 + 3 + 5 = 10, which is 3, a Wednesday. Why it works: 364 is a multiple
of 7, so a date moves one weekday in a 365-day year and two in a 366-day year.
January 1 shortcut for a year 20ab: add ab and the whole part of ab ÷ 4, modulo 7. January 1, 2050:
50 + 12 = 62, which is 6, a Saturday. The page says to add 1 for a leap year; checked by hand, that
is a slip: it must be subtract 1 (January 1, 2032: 32 + 8 = 40, which is 5, but the day is a
Thursday, 4), which matches the book's "remove $1 from your tip".

## guessing
Lesson 6, Guessing a number and other tricks (read 4 December 2026).
https://pi.math.cornell.edu/%7Emec/Winter2009/Blanco/guessing.html
Guessing a number x: triple it; if even halve it, if odd add 1 and halve; triple again; divide by 9
ignoring the remainder (the page's step leaves out "by 9", its example uses 9). If the answer is y,
x = 2y when the first product was even, 2y + 1 when odd. Example 5: 15, 8, 24, 2, so 2 × 2 + 1 = 5.
Algebra for x = 2a: 6a, 3a, 9a, a. Other tricks: double, add 4, halve, subtract the original number
always gives 2; a three-digit number with decreasing digits minus its reverse, plus the reverse of
that, gives 1089. Magic squares: a 4 × 4 square A of 1 to 16 whose rows, columns and diagonals sum
to 34. For a magic constant c > 34, take d = c − 34, divide by 4 for quotient q and remainder r, add
q to every cell except those holding 13, 14, 15, 16 in A, and add q + r to those. For c = 55,
d = 21 = 4 × 5 + 1. The corners, the middle four and other groups of four also sum to c. The page
says each row gains 4 × q + r = c; checked by hand, the gain is 4q + r = d = c − 34.
