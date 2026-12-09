# Spiegelhalter, The Art of Statistics: How to Learn from Data

David Spiegelhalter, The Art of Statistics: How to Learn from Data (Basic Books, New York, first US
edition September 2019; first published by Pelican, UK, March 2019), Barb's own epub copy
(~/Projects/books). Read in full on 9 December 2026: introduction, chapters 1 to 14, glossary and
endnotes. Figures and tables are images in the epub; their captions and the text describing them
were read. Barb's copy is for personal learning, so quotations are short; the rest is paraphrased.

## intro-shipman
Harold Shipman, a family doctor near Manchester, killed at least 215 mostly elderly patients
between 1975 and 1998. A simple graph of the times of day his patients died, against other local
doctors' patients, showed they overwhelmingly died in the early afternoon, when he made home
visits. The pattern needed no subtle analysis.

## intro-definitions
Turning the world into data needs definitions first. What is a tree? Most authorities count a
woody plant with a trunk at least 10 cm across at breast height; researchers estimated about 3.04
trillion trees on the planet. The UK's official definition of unemployment changed at least 31
times between 1979 and 1996. Statistics "are always to some extent constructed on the basis of
judgements".

## intro-limits
Data has two main limitations: it is almost always an imperfect measure of what we really care
about, and whatever we measure varies from place to place, person to person and time to time.

## intro-ppdac
The PPDAC cycle: Problem, Plan, Data, Analysis, Conclusion (and communication), then round again.
Careful planning and design are often skipped in the rush to analyse; good conclusions
acknowledge the limits of the evidence.

## intro-literacy
Data literacy is the ability both to carry out statistical analysis and to understand and
critique conclusions others draw from statistics. More data makes it harder, not easier, to draw
sound conclusions: "More data means that we need to be even more aware of what the evidence is
actually worth." Watch for selective reporting, the need for replication, and over-interpreting a
single study.

## ch1-bristol
Bristol children's heart surgery, 1984 to 1995: two data sources disagreed (62 deaths in 505
operations, 14%, against 71 in 563, 13%). Had Bristol had the UK's average risk it would have
expected 32 deaths instead of 62, reported as about 30 excess deaths in 1991 to 1995. Survival
after children's heart surgery in the UK and Ireland now averages 98% (2012 to 2015).

## ch1-framing
"5% mortality" sounds worse than "95% survival": positive and negative framing change the
emotional effect. Giving the number of people, not just the percent, can raise the sense of
risk. A London Underground advert said 99% of young Londoners do not commit serious youth
violence; reframed, that is 1% of about 1 million young people, around 10,000. Ideally show both
frames.

## ch1-league
Ranking hospitals in league tables can be grossly misleading: differences may be chance, and
hospitals take in different kinds of cases (a big specialist hospital may take the hardest).

## ch1-axis
Where a bar chart's axis starts matters. From 0% the hospitals all look the same; starting at
95% makes small, chance differences look dramatic: "the oldest trick of misleading graphics".
Alberto Cairo advises a "logical and meaningful baseline".

## ch1-categorical
A variable is any measurement that can take different values. Binary variables are yes/no;
categorical variables can be unordered (country), ordered (military rank) or grouped numbers
(BMI bands). Pie charts confuse, especially in 3D, which makes front slices look bigger;
compare by length in a bar chart instead.

## ch1-bacon
In 2015 the WHO's cancer agency (IARC) classed processed meat as a Group 1 carcinogen, which is
about how sure they are that a risk exists, not how big it is. 50 g a day, about a two-rasher
bacon sandwich, was linked to an 18% higher risk of bowel cancer. That is a relative risk.

## ch1-absolute
As an absolute risk: about 6 in 100 people who don't eat bacon daily get bowel cancer in their
lifetime; 18% more means about 7 in 100 among daily bacon eaters, one extra case per 100. "We
need to distinguish what is actually dangerous from what sounds frightening."

## ch1-frequencies
Expected frequencies, asking "what does this mean for 100 (or 1,000) people?", improve
understanding; giving only "18% increased risk" could be considered manipulative. Icon arrays
show 100 people with the cases marked.

## ch1-one-in-x
"1 in X" figures are hard to compare: asked which is bigger, 1 in 100, 1 in 10 or 1 in 1,000,
about a quarter of people got it wrong, because the bigger number means the smaller risk.

## ch1-odds
Odds are the chance of an event happening over the chance of it not happening: 6 out of 100
non-bacon eaters get bowel cancer and 94 don't, odds of 6 to 94. Medical research often reports
odds ratios. For rare events they are close to relative risks; for common events they can be
very different.

## ch1-statins
A 2013 study found 87% of people taking statins reported muscle pains, against 85% of those not
taking them: an absolute increase of 2 percentage points, a relative risk of 1.02. The odds ratio
was 1.18, and a newspaper misread it as a relative risk: statins "raise risk by up to 20 per
cent". The paper's abstract gave only the odds ratio.

## ch1-summary
Relative risks tend to exaggerate importance; give absolute risks for clarity. Expected
frequencies help understanding. Odds ratios belong in scientific work, not general
communication. Choose graphics with care.

## ch2-galton
In 1907 Francis Galton took 787 guesses at the dressed weight of an ox and chose the middle
value, 1,207 lb; the actual weight was 1,198 lb. This "wisdom of crowds" is a data summary: a
mass of numbers reduced to one.

## ch2-jellybeans
915 people guessed the number of jelly beans in a jar, from 219 to 31,337. The distribution was
highly skewed, with a long right-hand tail of very high guesses and a preference for round
numbers (a cluster at exactly 10,000). Plotted on a logarithmic scale, where 100 to 1,000 takes
the same space as 1,000 to 10,000, the pattern was fairly symmetric; excluding points is usually
not a good idea unless they are clear mistakes.

## ch2-displays
Strip-charts (dot-diagrams) show each point; box-and-whisker plots give a quick summary, with the
box covering the middle half; histograms count points in intervals and show the shape. There is
no single correct display.

## ch2-variables
Count variables take whole numbers (homicides a year, jelly-bean guesses); continuous variables
can in principle be measured to any precision (height, weight).

## ch2-averages
Three meanings of average: the mean (sum divided by the number of cases), the median (the middle
value when the numbers are in order; how Galton summarized his crowd) and the mode (the most
common value).

## ch2-mean-skew
Means are dragged up by a few very high values, so mean income or mean number of sexual partners
may look little like most people's experience. Most people have more than the mean number of
legs. Means "can be highly misleading" when data are skewed. Official house price indices use
medians because house prices have a long tail of expensive homes. "Average income" (mean) is not
"the income of the average person" (median).

## ch2-risk-average
1% of 63-year-old UK men die before turning 64, but many of those are already seriously ill, so
most healthy men that age have less than this average risk.

## ch2-crowd-result
The jelly-bean guesses had mean 2,408, mode 10,000 and median 1,775. The true number was 1,616:
45% guessed below and 55% above. The median was about 10% too high, closer than about 90% of the
individual guesses.

## ch2-spread
A single summary is not enough; we need the spread. The range is very sensitive to extremes. The
inter-quartile range, from the 25th to the 75th percentile, holds the central half of the data
(1,109 to 2,599 beans) and is unaffected by extremes. The standard deviation suits well-behaved
symmetric data; removing the single guess of 31,337 cut it from 2,422 to 1,398. Measures not
much affected by odd values, like the median and inter-quartile range, are called robust.

## ch2-natsal
Natsal-3 (about 2010, cost £7 million) asked people aged 35 to 44 how many opposite-sex partners
they had had. The most common answer was 1, the range huge, and means far above medians, a sign
of a long right-hand tail. Men reported about 60% more partners than women. In a closed
population the means should be essentially equal, which suggests men and women count or report
differently. People gave round numbers once past ten.

## ch2-look
"There is no substitute for simply looking at data properly."

## ch2-correlation
The Pearson correlation runs from −1 to 1 and says how close points on a scatter-plot fall to a
straight line: 1 is a perfect rising line, −1 a perfect falling one. A correlation near 0 can
hide a strong non-straight relationship. Spearman's rank correlation uses only the ranks, so it
is near 1 for any steadily rising curve.

## ch2-volume
Child heart surgery 1991 to 1995: busier hospitals had higher survival (Pearson 0.59, rank 0.85),
with Bristol a clear outlier at 71% survival. For 2012 to 2015 there was no clear relationship
(Pearson 0.17, rank −0.03); with so few hospitals, removing one moves the correlation to 0.42.

## ch2-not-cause
Correlation coefficients only summarize association; they cannot show that a relationship exists,
let alone why. Higher survival in busier hospitals could even run the other way: better hospitals
attract more patients.

## ch2-population
World population rose about three-fold since 1951 to nearly 7.5 billion. A logarithmic scale
separates the continents, showing Africa's steeper rise and Europe's recent decline. "It is
always valuable to split data according to a factor" that explains some of the variability.

## ch2-cairo
Alberto Cairo's four features of a good visualization: reliable information; a design that makes
relevant patterns noticeable; attractive, without getting in the way of honesty, clarity and
depth; organized to allow some exploration when appropriate.

## ch2-communication
The first rule of communication is to shut up and listen to the audience; the second is to know
what you want to achieve. Numbers do not speak for themselves: context, language and design shape
how they are received. Infographics tell a story; Hans Rosling's animated bubbles showed nearly
all countries moving along a common path toward health and wealth.

## ch2-summary
Skewed distributions are common and some summaries are very sensitive to outliers; summaries
always hide some detail. Look at pairs of numbers as scatter-plots and time series as
line-graphs.

## ch3-chain
Going from a survey to a claim about a whole country is a chain: what people reported tells us
about the truth for our sample, which tells us about the study population (who could have been
asked), which tells us about the target population. Problems can arise at each link.

## ch3-honesty
Self-reports can be inaccurate: men may overstate and women understate partner counts, with
rounding, poor memory and "social acceptability bias". Natsal's response rate is around 66%,
remarkably good for such questions; people in prisons, the services or convents were not
sampled.

## ch3-induction
Deduction works from general rules to particular conclusions and is logically certain; induction
works from particular instances to general conclusions and is generally uncertain. Learning from
data is induction.

## ch3-reliable-valid
Good measurement is reliable (low variability from occasion to occasion, repeatable) and valid
(measures what you want, without systematic bias).

## ch3-ryanair
In 2017 Ryanair said 92% of passengers were satisfied, but its survey only allowed the answers
excellent, very good, good, fair and OK.

## ch3-wording
A 2015 UK survey: 52% supported (41% opposed) "giving 16- and 17-year-olds the right to vote" in
the EU referendum, but only 37% supported (56% opposed) the logically identical "reducing the
voting age from 18 to 16". Wording reversed the majority.

## ch3-priming
Earlier questions can prime answers. Official surveys find about 10% of young people in the UK
consider themselves lonely; a voluntary BBC online questionnaire, which asked first about lacking
companionship and feeling left out, found 42%.

## ch3-random
Random sampling is the crucial way to avoid bias. George Gallup: you don't need to eat a whole
pan of soup to judge the seasoning, just taste a spoonful "provided you have given it a good
stir".

## ch3-draft
The 1969 Vietnam draft lottery put birthday capsules in a box by month without proper mixing, and
they were drawn from the top: 26 of 31 December birthdays were drafted against 14 in January.

## ch3-big-not-enough
Masses of data do not guarantee a good sample and can give false reassurance. Pollsters sampled
thousands for the 2015 UK general election and still did badly; an inquiry blamed
non-representative samples, with fewer than 10% of people phoned responding.

## ch3-external
External validity: even a perfect sample may not tell us about the people we care about, as when
a chemical is tested on mice, or a drug trialled only on adult men is used on women and children.

## ch3-crime
Crime in England and Wales has two sources: the Crime Survey (about 38,000 people questioned a
year) and police-recorded crime, which misses crimes not reported or not recorded. After a 2014
report criticized police recording, recorded sexual offences rose from 64,000 (2014) to 121,000
(2017). Between 2016 and 2017 the survey estimated crime fell 9% while police recorded 13% more
offences. Statisticians trust the survey more; police-recorded crime lost its national-statistic
status in 2014.

## ch3-biases
Lists of biases include allocation bias (systematic differences in who gets each treatment) and
volunteer bias (volunteers differ from the general population).

## ch3-normal
The normal distribution, the bell-shaped curve, explored by Gauss in 1809, is expected for traits
driven by many small influences: birth weight within one group, height, cognitive skills. Income
is not normal; it has a long right-hand tail. US full-term births to non-Hispanic white women in
2013 (over a million) fit a normal curve with mean 3,480 g and standard deviation 462 g.

## ch3-sd-rule
Roughly 95% of a normal population lies within two standard deviations of the mean, and 99.8%
within three. The number of standard deviations a value lies from the mean is its Z-score.

## ch3-baby
A 2,910 g baby is about 1.2 standard deviations below that mean, on the 11th percentile: 11% of
such babies weigh less. Its growth would be tracked against the 11th percentile, and a drop in
percentile could be a concern. Below 2,500 g is "low birth weight": the curve predicts 1.7%, and
1.3% (14,170) actually were.

## ch3-percentiles
The 50th percentile is the median; for a symmetric distribution like the normal it equals the
mean. The 25th and 75th percentiles are the quartiles (3,167 g and 3,791 g for these babies), and
the distance between them is the inter-quartile range.

## ch3-two-roles
The shaded area under the curve below 2,500 g is both the proportion of the population that is
low birth weight and the probability that a randomly chosen baby weighs under 2,500 g.

## ch3-populations
Three kinds of population: literal (an identifiable group you could pick from), virtual (all the
measurements a device could take, as with repeated blood pressure readings) and metaphorical
(when you have all the data, imagine it drawn from all the ways things could have turned out).

## ch3-summary
Statistics describe data; parameters describe a population. The best way from sample to study
population is a random sample.

## ch4-brain
A Swedish study of over 4 million people found men of higher socioeconomic position had a
slightly higher rate of brain tumour diagnosis. A press release turned it into "education", and a
newspaper into "Why Going to University Increases Risk of Getting a Brain Tumour". The authors
themselves suspected that wealthier, educated people are simply more likely to be diagnosed and
registered: ascertainment bias.

## ch4-mozzarella
"Correlation does not imply causation" dates to 1900. US mozzarella consumption and civil
engineering doctorates (2000 to 2009) correlate at 0.96, presumably because both rose over time.
Apophenia is the tendency to see connections between unrelated events.

## ch4-causation
Statistical causation is not deterministic: most smokers don't get lung cancer and some
non-smokers do. "X causes Y" means that if we intervene to make X happen, Y tends to happen more
often. So we can never say X caused Y in one specific case, and to be confident we need to
intervene, ideally in experiments, more than once.

## ch4-statin-me
Spiegelhalter takes a statin daily. He will never know if it helps him personally; he can only
know that on average it benefits a large group of people like him, from large trials.

## ch4-rct
A fair test, the randomized controlled trial: a control group given a placebo; random allocation
so the groups are alike in everything, "including those factors that we don't know about";
analysis by the group people were allocated to (intention to treat); blinding of participants,
of staff and of those assessing outcomes; treating the groups equally; following up everyone.
Then don't rely on a single study, and combine all studies in a systematic review and
meta-analysis.

## ch4-hps
The Heart Protection Study (late 1990s) randomized 20,536 people at raised risk to 40 mg of
simvastatin or a dummy tablet, with 99.6% follow-up at five years. Heart attacks fell from 11.8%
to 8.7%, an absolute reduction of 3.1%: about 31 prevented per 1,000, so about 30 people took a
statin for five years to prevent one heart attack. Because 18% stopped their statins and 32% of
the placebo group started taking them, the researchers estimate the effect of actually taking a
statin is about 50% higher.

## ch4-history
The first proper clinical trial, of streptomycin for tuberculosis in 1948, randomized partly
because there wasn't enough of the drug for everyone. Many treatment choices, even mastectomy
against lumpectomy, were settled by the flip of a (computer) coin in trials.

## ch4-other-rcts
Randomized trials now test policies: students retaking GCSE maths or English who nominated a
"study supporter" to get encouraging texts had a 27% higher pass rate. A trial of prayer for
over 1,800 heart bypass patients found no benefit; the only effect was slightly more
complications in those who knew they were prayed for. Websites run A/B tests on layouts.

## ch4-observational
When data don't come from an experiment they are observational. A cross-sectional study found
ear length rises with age; whether ears grow, generations differ, or small-eared men die sooner
would need a prospective cohort, retrospective cohort, or case-control study.

## ch4-confounder
A common cause that influences both things is a confounder: ice-cream sales and drownings both
rise with warm weather. Adjust (stratify) by looking within each level of the confounder, such
as days of similar temperature.

## ch4-simpson
Cambridge, 1996: overall, 24% of 2,470 men and 23% of 1,184 women were accepted to five STEM
subjects, yet in each subject women's acceptance rate was higher. Women applied more to
competitive subjects like medicine. This reversal on adjusting for a factor is Simpson's paradox.

## ch4-reverse
"A nearby Waitrose adds £36,000 to house prices" (2017) was just a correlation; Waitrose opens
stores in wealthy areas, so the causation probably runs the other way: reverse causation.
Non-drinkers' higher death rates partly reflect ill people having stopped drinking; careful
studies exclude ex-drinkers, and some benefit of moderate drinking may remain but is "deeply
contested".

## ch4-lurking
"Fizzy drinks make teenagers violent" might be reversed (violence works up a thirst) or due to a
common factor such as peer group. Unmeasured common causes are lurking factors.

## ch4-examples
Autism is often diagnosed soon after vaccination because both happen around the same age. Fewer
of the people dying now are left-handed because many were forced to switch hands as children.
Popes die older because they are chosen from people who didn't die young.

## ch4-bradford-hill
Austin Bradford Hill designed the streptomycin trial and, with Richard Doll, confirmed smoking
causes lung cancer. His 1965 criteria (as revised by Howick and colleagues): an effect too large
for plausible confounding; cause before effect, in the right place; dose response and
reversibility; a plausible mechanism; fits what is known; replicated; found in similar studies.

## ch4-courts
Some courts accept causation "on the balance of probabilities" if the relative risk is above two:
then more than half the cases among the exposed would have been caused by the exposure.

## ch4-summary
Randomized trials are the best framework for establishing causation; observational data may be
distorted by confounders or lurking factors, and judgement is always needed.

## ch5-galton-heights
Galton (1886) recorded heights of parents and adult children. For 465 fathers and sons the
Pearson correlation was 0.39. The least-squares line (the one that makes the sum of squared
residuals smallest, from Legendre and Gauss) runs below the line of equality for tall fathers
and above it for short ones.

## ch5-regression-mean
Tall fathers tend to have slightly shorter sons, short fathers slightly taller sons: Galton's
"regression to mediocrity", now regression to the mean. The same holds for mothers and
daughters, and gave "regression" its name.

## ch5-gradient
The gradient (regression coefficient) tells how much the response is expected to change, on
average, for a one-unit difference in the explanatory variable: if Alice is one inch taller than
Betty, Alice's adult daughter is predicted to be 0.33 inches taller than Betty's. Read causally,
it would be the change if we intervened, which can't be done with adult heights.

## ch5-model
A model is a "representation of some aspect of the world which is based on simplifying
assumptions" (US Federal Reserve). Observation = deterministic model + residual error, where
"error" is not a mistake but what the model can't capture: the signal and the noise.

## ch5-speed-cameras
"Just because we act, and something changes, it doesn't mean we were responsible for the
result." Speed cameras are put where there have recently been accidents; when accidents then
fall, the cameras get the credit. Runs of luck end: that is regression to the mean too. Trials
that randomly allocated cameras estimate about two-thirds of the apparent benefit is regression
to the mean.

## ch5-rtm-examples
Football managers sacked after a losing run, whose successors get credit for the return to
normal; fund managers who decline after a couple of good years; the "curse of Sports
Illustrated". Teams that do well one year tend to drop the next, especially in an evenly matched
league.

## ch5-pisa
In the PISA maths tables, change in rank from 2003 to 2012 correlated −0.60 with starting rank:
top countries tended to drop, bottom ones to rise. Pure chance with regression to the mean would
give about −0.71, suggesting differences between countries were far smaller than claimed.

## ch5-placebo
Much of the improvement in the placebo arm of a trial may be regression to the mean: people join
trials when they have symptoms, and many would have got better anyway.

## ch5-multiple
Multiple regression uses several explanatory variables. Allowing for the father's height cuts
the mother-daughter coefficient from 0.33 to 0.30; allowing for the mother's cuts father-son from
0.45 to 0.41, perhaps because tall women tend to marry tall men. Adjusting for confounders "can
never be wholly adequate": a lurking factor may remain.

## ch5-logistic
For proportions, logistic regression keeps predictions between 0% and 100%; a straight line would
predict over 100% survival for a huge hospital.

## ch5-box
George Box: "All models are wrong, some are useful." A model is a map, not the territory. The
2007-2008 financial crisis is largely blamed on trusting models that assumed mortgage failures
were only moderately correlated; when the market turned they failed together.

## ch6-algorithms
An algorithm built from past data gives an answer for each new case with little human input; it
is technology, not science. Two tasks: classification (what kind of situation is this?) and
prediction (what will happen?). Machine learning has driven "narrow" AI in speech recognition,
translation, vision and games.

## ch6-big
Data can be big in the number of cases (n) or in the number of features measured on each (p).
"These trough-loads of data do not speak for themselves."

## ch6-titanic
About 700 of more than 2,200 people on the Titanic survived. Using 1,309 passengers, split at
random into a training set (897) to build the algorithm and a test set (412) kept apart to judge
it, survival was higher for better classes, women, children and higher fares. "Nobody survived"
is 61% right; "all women survive, no men" 78%.

## ch6-tree
A classification tree asks yes/no questions in turn. Francis Somerton, a third-class "Mr" from
Ilfracombe, fell in a branch where 16% survived. The tree was 82% accurate on training data and
81% on test data.

## ch6-sens-spec
Sensitivity is the percentage of true positives (here, survivors) correctly identified;
specificity the percentage of true negatives correctly identified. The terms come from medical
testing. Raising the threshold for predicting survival from 50% to 70% changed specificity and
sensitivity from 0.84 and 0.78 to 0.98 and 0.50.

## ch6-roc
An ROC curve plots sensitivity against specificity over every threshold. The area under it is
0.5 for a useless algorithm and 1 for a perfect one; 0.82 means an 82% chance a random survivor is
given a higher probability than a random non-survivor. Above 0.8 is fairly good.

## ch6-calibration
Weather forecasters run an ensemble of, say, fifty models; rain in five gives a 10% "probability
of precipitation". Good probabilities are calibrated: on days given a 70% chance of rain, it
should rain on about 70% of them.

## ch6-brier
The Brier score is the mean squared error of probability forecasts, scoring rain as 1 and none as
0 (Glenn Brier, 1950). Compared with a no-skill climate forecast it gives a skill score; rain
forecasts now score about 0.4 for the next day and 0.2 a week ahead. For the Titanic, giving
everyone 39% scores 0.232; the simple tree 0.139, a 40% improvement.

## ch6-overfit
Making an algorithm too complex fits the noise rather than the signal: over-fitting. A bigger
Titanic tree scored 83% on training data but no better on test data, and a worse Brier score.
xkcd's "rules" for US presidents each broke at the next election (no Catholic could win, until
Kennedy in 1960).

## ch6-bias-variance
Matching you to 10,000 similar people gives a reliable but crude estimate; matching on everything
until two people remain gives a closely matched but unreliable one. The balance is the
bias/variance trade-off. Cross-validation (build on 90% of the training data, test on the other
10%, ten times over) protects against over-fitting.

## ch6-complex
Random forests, support vector machines, neural networks (deep learning) and nearest-neighbour
methods can be used too. On the Titanic test data no algorithm clearly won; the naive "women
survive" rule nearly matched them on accuracy. Netflix's $1 million prize winner was too complex
to use. Black boxes can't explain themselves or be checked for bias.

## ch6-luckiest
Karl Dahl, a 45-year-old third-class joiner travelling alone, was the most surprising survivor;
two algorithms gave him 0%. He apparently dived in and climbed into Lifeboat 15.

## ch6-problems
Four concerns: lack of robustness when the world changes (Google Flu Trends over-predicted flu
badly in 2013); ignoring chance variation (in Virginia a quarter of teachers' ratings moved more
than 40 points on a 1 to 100 scale from one year to the next); implicit bias (a husky detector
was really detecting snow; postcodes can proxy for race); and lack of transparency (proprietary
recidivism scores used in sentencing).

## ch6-predict
Predict 2.1, built from 5,700 UK breast cancer cases with treatment effects taken from large
trials and checked on 27,000 more women, shows the proportion of similar women expected to
survive five and ten years with each extra treatment. It is open source and used for tens of
thousands of cases a month.

## ch6-ai
Judea Pearl: algorithms that model associations answer "we have observed X, what next?", but
not "what if we do X?" or "what if we hadn't?", which needs a causal model. "A basic humility
when building algorithms is crucial."

## ch7-unemployment
In January 2018 the BBC reported "UK unemployment fell by 3,000 to 1.44 million". The official
margin of error was ±77,000: the true change could have been anything from a fall of 80,000 to a
rise of 74,000. The figure came from a survey of about 100,000 people. A US rise of 108,000 had a
margin of error of ±300,000.

## ch7-uncertainty
"Anyone can make an estimate, but being able to realistically assess its possible error is a
crucial element of statistical science." Reporting a survey's 7% as if 7% of the whole
population were unemployed confuses the sample with the population. Seven out of 100 people
would give 7% too, but you would trust it far less; sample size should affect your confidence.

## ch7-symbols
Statistics (sample) and parameters (population) are often written with Roman and Greek letters:
m and μ for means, s and σ for standard deviations.

## ch7-sample-size
Drawing ever larger random samples from the 796 men in Natsal-3, small samples were bumpy and
sensitive to single points (the first 10 had a mean of 21.1 partners); as the sample grew the
statistics settled toward those of the whole group, the mean heading toward about 15.

## ch7-bootstrap
To see how much an estimate would vary, resample from the sample itself: draw the same number of
points at random, replacing each one, and recompute; repeat 1,000 times. This is bootstrapping,
and needs no assumption about the population's shape. The range holding 95% of the bootstrap
means is a 95% uncertainty interval, or margin of error.

## ch7-clt
The bootstrap means were almost symmetric even though the data were skewed: a first glimpse of
the Central Limit Theorem, that sample means tend toward a normal distribution as sample size
grows, almost regardless of the shape of the data.

## ch7-narrower
The bootstrap distributions, and so the 95% intervals, get narrower as the sample size grows.

## ch7-galton
Bootstrapping 433 mother-daughter pairs gives a 95% interval for the regression gradient of 0.22
to 0.44 around the estimate of 0.33.

## ch8-chevalier
The Chevalier de Méré, a 17th-century gambler, bet on getting a six in at most four throws of
a die (he wins about 52% of the time) and on a double six in 24 throws of two dice (he wins
about 49%). Pascal and Fermat's letters on such problems in the 1650s started probability theory.

## ch8-mps
In 2012, 97 MPs were asked the probability of two heads in two coin tosses; 60 could not give
the correct answer.

## ch8-tree
An expected frequency tree: imagine tossing two coins four times; expect one head-head, so the
probability of two heads is 1 in 4. Rules: a probability is between 0 and 1; the complement
rule, the probability of an event not happening is 1 minus the probability it happens (at least
one tail = 1 - 1/4 = 3/4); the addition (OR) rule, add probabilities of events that cannot
happen together; the multiplication (AND) rule, multiply probabilities of independent events
(1/2 x 1/2 = 1/4). All probabilities are conditional on what we know.

## ch8-mammogram
Breast screening is about 90% accurate (90% of women with cancer and 90% without are correctly
classified), and about 1% of women screened have cancer. Of 1,000 women, 10 have cancer and 9
of them test positive; of the 990 without, 99 test positive. So 108 test positive (about 11%),
and only 9 of the 108, about 8%, actually have cancer. Most positives are false.

## ch8-prosecutor
The prosecutor's fallacy: a 1-in-a-billion chance that an innocent person matches the DNA is
misread as a 1-in-a-billion chance that the matching person is innocent. Swapping the condition
is like going from "if you're the Pope, you're a Catholic" to "if you're a Catholic, you're the
Pope".

## ch8-meanings
Probability can be read as classical (equally likely outcomes), enumerative (pulling one of 3
white and 4 black socks gives 3/7 white), long-run frequency, propensity, or subjective (a
personal judgement of belief); Spiegelhalter prefers the subjective view, the basis of Bayesian
statistics.

## ch8-three
Probability is used in three situations: a randomizing device (dice, lotteries), random
sampling (picking people at random), and no randomness at all but acting as if there were.

## ch8-homicides
England and Wales had 1,545 homicides in the 1,095 days from April 2014 to March 2016, an
average of 1.41 a day. The daily counts fit a Poisson distribution: the chance of exactly 5 in
a day is 0.01134, so about 12.4 such days were expected, and there were 13. The chance of 7 or
more in a day is 0.07%, about once every 1,535 days, roughly every four years.

## ch8-quetelet
Adolphe Quetelet's "average man" and social physics: individual events are unpredictable, yet
overall patterns are remarkably regular. "Chance" stands for the natural, unavoidable
variability.

## ch9-binomial
If a population is exactly 20% left-handed, a sample of one gives a proportion of 0 or 1 (with
probabilities 0.8 and 0.2); a sample of two gives 0, 0.5 or 1 (0.64, 0.32, 0.04). Probability
theory gives the distribution of the observed proportion for any sample size: the binomial
distribution. All of them have mean (expectation) 0.2. The standard deviation of a statistic is
called its standard error. As samples grow, the distributions become symmetric and normal-shaped
and get tighter.

## ch9-funnel
A BBC headline in September 2011 reported a threefold variation in UK bowel-cancer death rates,
from 9 per 100,000 in Rossendale to 31 per 100,000 in Glasgow City (2008). Blogger Paul Barden
plotted rates against district population: a funnel plot, with control limits holding 95% and
99.8% of results if every district had the same underlying risk. The points fell within the
limits (except Glasgow City). Small districts have few cases, so chance gives them more extreme
rates; Rossendale's rate rested on only 7 deaths. A threefold variation was expected even if
the risk were the same everywhere. Funnel plots find outliers without spurious league tables.

## ch9-large-numbers
The Law of Large Numbers (Jacob Bernoulli, early 18th century): flip a fair coin more and more
times and the proportion of heads gets closer to 50%. The gambler's fallacy is believing that
tails is "due" after a run of heads; the coin has no memory and does not compensate for past
imbalances, it simply overwhelms them with more new, independent flips.

## ch9-clt
The Central Limit Theorem (first proved by Abraham de Moivre in 1733 for the binomial): whatever
the shape of the population distribution, for large samples the average can be treated as drawn
from a normal curve, with the same mean as the original distribution and a standard deviation
called the standard error.

## ch9-aleatory
Aleatory uncertainty is the chance of an unpredictable future event (a coin before it is
flipped, a lottery ticket); epistemic uncertainty is our ignorance about something fixed but
unknown (a flipped coin covered up, a scratch card). Statistics deal with epistemic uncertainty
about quantities in the world.

## ch9-confidence
A confidence interval is the range of population values for which our observed statistic is a
plausible consequence. Labelled 95% because, with repeated use, 95% of such intervals should
contain the true value; you cannot claim that one specific interval has a 95% probability of
containing it. Formalized in the 1930s by Jerzy Neyman and Egon Pearson. 95% intervals are
generally about plus or minus two standard errors; the US Bureau of Labor Statistics uses 90%
intervals for unemployment, the UK Office for National Statistics 95%.

## ch9-margin
The UK unemployment change of 3,000 had a margin of error of ± 77,000, so we cannot even be sure
whether unemployment went up or down. Rule of thumb: for a percentage from a random sample, the
margin of error (in %) is at most plus or minus 100 divided by the square root of the sample
size. For the standard survey of 1,000 people that is ± 3%: if 400 prefer coffee, estimate 40 ±
3%, between 37% and 43%. This holds only if the sample was random, everyone replied, had an
opinion and told the truth.

## ch9-polls
Before the UK general election of June 2017, polls of about 1,000 people varied around their
running average far more than ± 3%, so the claimed margins of error could not be right; likely
causes include telephone polls with response rates of perhaps 10% to 20%, mainly landlines.
Spiegelhalter's sceptical heuristic: double any quoted margin of error in a poll to allow for
systematic errors.

## ch9-type-ab
Measurement scientists split margins of error into Type A (statistical, shrinks with more
observations) and Type B (systematic, does not shrink; needs judgement or outside evidence).
Early 20th-century intervals for the speed of light did not include today's accepted value. No
clever method can remove biases from badly collected data.

## ch9-homicides
England and Wales had 497 homicides from April 2014 to March 2015 and 557 the next year. Treating
a year's count as one Poisson observation, its standard error is the square root of the count
(about 22.3 for 497), giving a 95% interval of 497 ± 43.7, about 453 to 541. The 2015-16
interval ran from 511 to 603, overlapping. The 95% interval for the change of 60 ran from -4 to
+124, just including 0: we cannot conclude with 95% confidence that the underlying rate changed,
but it would be unreasonable to say there was no change. Such intervals express uncertainty
about underlying risk, not about the count itself.

## ch9-summary
Margins of error usually do not include systematic error from non-random causes; judgement and
outside knowledge are needed for those. Confidence intervals can be calculated even when all the
data are observed.

## ch10-arbuthnot
John Arbuthnot examined London baptisms for the 82 years 1629-1710: more boys than girls every
year, an overall sex ratio of 107 boys per 100 girls. If boys and girls were equally likely,
this would be like 82 heads in a row, probability 1/2^82. The natural sex ratio is now
considered around 105, 21 boys for every 20 girls. This was the world's first test of
statistical significance.

## ch10-null
A hypothesis is a proposed explanation, a provisional working assumption. The null hypothesis is
the simplified model we work with until there is enough evidence against it, for example
"statins do not reduce the risk of heart attacks and strokes". We never prove it; Fisher: the
null hypothesis is "never proved or established, but is possibly disproved". As in a criminal
trial, a defendant can be found guilty but nobody is found innocent, only not proven guilty.
Formal testing protects us against our tendency to see patterns that are not there (apophenia).

## ch10-arms
Of 54 post-graduate students, 32 (59%) folded their arms right over left; 9/14 women (64%) and
23/40 men (57%), a difference of 7%. A permutation test, shuffling the arm-crossing answers at
random 1,000 times, shows what differences chance alone produces; the observed 7% sits near the
centre. Other studies have found no link between arm-crossing and gender.

## ch10-pvalue
A P-value is the probability of getting a result at least as extreme as we did, if the null
hypothesis (and all other modelling assumptions) were really true. For the arm-crossing data the
one-tailed P-value is 0.45 and the two-tailed (either direction) 0.89. Arbuthnot's 1/2^81 might
be the first recorded two-sided P-value.

## ch10-significance
If a P-value is small enough the result is called statistically significant, a term popularized
by Ronald Fisher in the 1920s. In the tea tasting test, a woman who picked out all four milk-first
cups of eight had a 1 in 70 chance of doing so by guessing. Fisher used P < 0.05 and P < 0.01
as convenient thresholds, which became conventions; exact P-values are now recommended. The
P-value depends on all the model's assumptions, such as no systematic bias and independent
observations.

## ch10-steps
Steps of null hypothesis significance testing (NHST): set up a null hypothesis H0; choose a test
statistic; work out its distribution if the null were true; find the P-value, the tail-area for
the observed statistic; define "extreme" carefully (one or two sides); declare significance if
P is below a threshold.

## ch10-ci-link
A two-sided P-value is less than 0.05 if the 95% confidence interval does not include the null
value (generally 0); a 95% confidence interval is the set of null hypotheses not rejected at
P < 0.05. The unemployment change of -3,000 with interval -80,000 to +74,000 is therefore not
significant. Not significantly different from 0 does not mean the null is true.

## ch10-hps
In the Heart Protection Study the confidence intervals easily excluded 0% and the P-value for the
27% reduction in heart attacks was around 1 in 3 million, the consequence of a massive study.

## ch10-t
The t-value is the estimate divided by its standard error: how many standard errors the estimate
is from 0. For large samples a t-value above 2 or below -2 corresponds to P < 0.05. "Student" was
William Gosset of the Guinness brewery (1908). The Titanic classification tree's winning Brier
score margin of 0.003 had a P-value of 0.59: no good evidence it was truly best.

## ch10-multiple
If a drug truly does not work, one trial has a 5% chance of a significant (false-positive)
result; two trials close to 10%; ten trials about 40%. This is multiple testing. In 2009 an fMRI
study of a dead 4lb Atlantic salmon shown photos of human emotions found 16 of 8,064 brain sites
"significant" at P < 0.001; about 8 would be expected by chance. The Bonferroni correction uses a
threshold of 0.05 divided by the number of tests (genome studies demand about 1 in 20 million).
The false discovery rate controls the share of discoveries that are false. Replication also
helps: the FDA usually requires two independent trials each significant at P < 0.05, so the
chance of approving a useless drug is 0.05 x 0.05 = 1 in 400.

## ch10-higgs
The Higgs boson discovery at CERN in 2012 was a "five-sigma" result: a P-value of less than 1 in
3.5 million, five standard errors from the null hypothesis. Physicists adjust for testing at many
energy levels (the "look elsewhere effect") and wanted any replication to agree.

## ch10-errors
Neyman and Pearson (1930s) added an alternative hypothesis. A Type I error rejects a null that
is true (convicting an innocent person); a Type II error fails to reject a null when the
alternative holds (acquitting a guilty one). The size α (often 0.05) is the Type I error rate;
power, 1 - β, is the chance of correctly detecting a real effect. At a fixed sample size,
raising power by loosening the threshold raises Type I errors. Trials are often planned with
α = 0.05 and 80% power; small psychology and neuroscience studies (as few as 20 per condition)
can miss real effects.

## ch10-hps-size
The Heart Protection Study was planned for over 90% power to detect a 25% reduction in coronary
deaths at p < 0.01, which required over 20,000 participants; it found a 13% reduction in all-cause
mortality, close to the 15% planned for.

## ch10-shipman
Comparing Harold Shipman's death certificates for patients 65 or over with those expected from
his practice list gave an excess of 174 women and 49 men by 1998, almost exactly the victims later
confirmed. Testing each year, by 1979 he had 40 deaths against 25.3 expected (one-sided P =
0.004). But testing all 25,000 GPs at 0.05 would flag about 1,300 innocent doctors each time; a
Bonferroni threshold of 1 in 500,000 would have flagged him in 1984 (105 deaths, 59.2 expected).
Repeated testing as data accumulate will eventually reject a true null (the Law of the Iterated
Logarithm), so sequential methods (the Sequential Probability Ratio Test, from wartime quality
control) are needed; it would also have alerted in 1984, and around 175 lives might have been
saved. A pilot monitoring system flagged a GP in a south-coast town with many retirement homes
who helped patients die at home: systems detect outliers but cannot say why.

## ch10-false-discoveries
Of 1,000 studies with size 5% and 80% power where only 10% of nulls are false: 80 of 100 real
effects are found and 45 of 900 true nulls are wrongly rejected, so 45 of 125 "discoveries" (36%)
are false. John Ioannidis (2005) claimed most published research findings are false. Moving the
threshold to P < 0.005 would leave 4.5 false of 84.5 discoveries (5%).

## ch10-asa
In 2016 the American Statistical Association agreed six principles on P-values: (1) they can
indicate how incompatible the data are with a specified model; (2) they do not measure the
probability that the hypothesis is true, or that the data were produced by chance alone; (3)
decisions should not rest only on passing a threshold; (4) proper inference needs full reporting
and transparency; (5) a P-value does not measure the size of an effect or its importance; (6) a
P-value near 0.05 offers only weak evidence against the null.

## ch10-higgs-press
The BBC correctly reported "about a one-in-3.5 million chance that the signal they see would
appear if there were no Higgs particle"; Forbes wrongly said the chances were less than 1 in a
million that it is not the Higgs, the prosecutor's fallacy.

## ch10-not-significant
A study found only older women might benefit from moderate drinking, but other groups' wide
intervals were fully compatible with a 10% to 20% reduction in mortality; The Times reported
"Alcohol Has No Health Benefits After All". Reading "not significantly different from 0" as "the
effect is 0" is very misleading, especially in small, low-power studies.

## ch10-brain-tumour
A Swedish study found a 19% relative increase in brain tumour risk between the lowest and highest
education levels (95% interval 7% to 33%). With 3,715 tumours in over 2,000,000 men over 18 years
(about 1 in 600), that is about 5 tumours per 3,000 least-educated men against 6 per 3,000 most
educated. Big data can give results that are statistically significant but not of practical
significance.

## ch11-bayes
Thomas Bayes, a Nonconformist minister from Tunbridge Wells who died in 1761, used probability to
express our ignorance about things that are fixed but unknown (epistemic uncertainty), not only
future chance events. Such probabilities are subjective, depend on our knowledge, and should
change as new information arrives. Bayes' theorem is a formal mechanism for learning from
experience: the data do not speak for themselves; background knowledge has a central role.
Spiegelhalter calls the subjectivist Bayesian approach the most satisfying for him.

## ch11-coins
Three coins: two-headed, fair, two-tailed. Pick one at random, flip it: heads. The chance the
other side is also heads is 2/3, not 1/2. Over six imagined repetitions, three flips give heads
and two of those come from the two-headed coin, which has two chances to show a head.

## ch11-doping
A doping test "95% accurate" (95% of dopers and 95% of non-dopers correctly classified), with 1
in 50 athletes doping. Of 1,000 athletes, 20 dope and 19 test positive; 49 of the 980 clean
athletes also test positive. Of 68 positives, only 19 (28%) are doping; 72% of positives are
false accusations. Reversing the tree to put the test first is what Bayes' theorem does
("inverse probability" until the 1950s). Confusing the probability of doping given a positive
test (28%) with a positive test given doping (95%) is the same mistake as misreading P-values
and the prosecutor's fallacy.

## ch11-odds
The odds of an event are its probability divided by the probability of it not happening: a head
has odds 1 (1/2 divided by 1/2); a six on a die 1/6 divided by 5/6 = 1/5, "5 to 1 against".

## ch11-likelihood-ratio
A likelihood ratio compares the support a piece of evidence gives two hypotheses: the probability
of the evidence if A is true divided by its probability if B is true. For the doping test,
0.95/0.05 = 19: a positive result is 19 times more likely if the athlete is guilty.

## ch11-theorem
Bayes' theorem: initial (prior) odds x likelihood ratio = final (posterior) odds. Doping: 1/49 x
19 = 19/49, a probability of 19/68 = 28%. With new independent evidence, the posterior becomes
the new prior; combining evidence multiplies the likelihood ratios.

## ch11-richard
In August 2012 archaeologists dug in a Leicester car park for Richard III, killed at Bosworth in
1485 aged 32. A sceptical prior: 1/2 that the burial story is true x 1/2 that the remains were
undisturbed x 1/100 that the first skeleton is him = 1/400. Forensic findings (radiocarbon date,
male of about thirty, scoliosis, mutilation, shared mitochondrial DNA) had a combined likelihood
ratio of about 6.7 million, giving odds around 17,000 to 1 that it was Richard III. British
courts allow individual likelihood ratios, such as for DNA (random match probability), but not
multiplying them together.

## ch11-archbishop
Keynes's thought experiment: the Archbishop of Canterbury deals himself a royal flush. The
likelihood ratio for cheating is about 72,000, "very strong" evidence; but with prior odds of 1
to 1,000,000 against him cheating, the posterior odds are about 7/100, a 7% probability. A
stranger in a pub would get less benefit of the doubt. Prior odds matter.

## ch11-thumbtack
Bayes' 1763 question: after 15 point-up in 20 thumbtack flips, the chance of point-up next
might be 16/22 = 73% rather than 15/20. His billiard table: with 2 of 5 red balls left of a
randomly placed line, estimate its position as (2+1)/(5+2) = 3/7, as if two imaginary balls had
landed one each side. Estimates are pulled toward the middle: shrinkage. Prior + data
(likelihood) give the posterior distribution; a 95% interval from it narrows with more data.
There is no "true" prior: check how sensitive conclusions are to other reasonable priors.

## ch11-mrp
Multi-level regression and post-stratification (MRP) estimates voting in small cells of similar
people and assumes areas are similar, pulling imprecise estimates together. In 2016 MRP polls got
50 of 51 US states and DC right (only Michigan wrong) from 9,485 interviews; in 2017 YouGov's MRP
predicted a hung parliament with 42% for the Conservatives, which happened. It cannot fix
systematically misleading answers.

## ch11-bayes-factor
For scientific hypotheses the equivalent of a likelihood ratio is the Bayes factor, which depends
on priors for unknown quantities and so is controversial. P = 0.05 corresponds to Bayes factors of
about 2.4 to 3.4, weak evidence. Kass and Raftery's scale calls a Bayes factor above 150 very
strong, while courts want a likelihood ratio of 10,000. A 50:50 prior on the Higgs boson and a
Bayes factor of about 80,000 gives a probability of 0.99999.

## ch11-schools
Classical or frequentist methods rest on long-run sampling properties; Bayesian ones combine a
prior with the likelihood to get a posterior. A Bayesian 95% interval does mean a 95% probability
the true value lies inside. Fisher fought Neyman and Pearson from 1935; practice is now a
pragmatic mix. Spiegelhalter: reasonable statisticians generally reach similar conclusions; the
real problems are inadequate design, biased data, inappropriate assumptions and poor scientific
practice.

## ch12-bem
In 2011 psychologist Daryl Bem reported that students guessing which of two curtains hid an image
(placed at random after they chose) were right 53% of the time for erotic images (P = 0.01), and
found significant results in eight of nine precognition studies with over 1,000 participants.
He adjusted designs in response to data, highlighted particular groups, and restarted
experiments that "just wasn't going anywhere". Others failed to replicate, and the journal
refused to publish the failed replications. A classic case of too many researcher degrees of
freedom, and a catalyst for soul-searching in science.

## ch12-reproducibility
The Reproducibility Project repeated 100 psychology studies with larger samples: 97% of the
originals were significant but only 36% of the replications. Only 23% of originals and
replications differed significantly from each other; Andrew Gelman: the difference between
"significant" and "not significant" is not itself statistically significant. Replication
effects were on average in the same direction but about half the size: "regression to the
null", early exaggerated estimates shrinking later, partly because lucky big findings get
prominent publication.

## ch12-ppdac-wrong
Statistics can go wrong at every PPDAC stage. Planning: convenient rather than representative
samples (telephone election polls), leading questions, unfair comparisons (assessing homeopathy
only in volunteers), studies too small (low power), not collecting confounders, no blinding.
Fisher: consulting the statistician after an experiment is often merely asking for a post
mortem. Data: missing responses, drop-outs, slow recruitment. Analysis: simple mistakes, such as
the Reinhart-Rogoff 2010 spreadsheet that left out five countries, or AXA Rosenberg's coding error
(risk too small by a factor of ten thousand, $217 million of client losses, a $242 million fine).

## ch12-wrong-methods
Wrong methods include analysing a cluster-randomized trial as if people were individually
randomized; saying two groups differ because one changed significantly from baseline and the
other did not (a test of interaction is needed); and reading non-significant as no effect (men
50-64 drinking 15-20 units a week had significantly lower mortality, those drinking slightly more
or less did not, yet the confidence intervals showed negligible difference between the groups).

## ch12-selective
Running many tests and reporting only the most significant is like televising only the goals a
team scores. Scott Harkonen, CEO of InterMune, publicized a significant benefit in a subset of
patients from a trial showing no overall benefit; in 2009 he was convicted of wire fraud. A later
trial found no benefit in that subset. John Bohannon's hoax "Chocolate Accelerates Weight Loss"
study had five subjects per group, many tests, and only the significant one reported (P = 0.04).

## ch12-fraud
Deliberate fabrication seems relatively rare: about 2% of scientists admit falsifying data. Uri
Simonsohn spotted three standard deviations, from separate groups of 15, all equal to 25.11; the
chance was vanishingly small and the researcher resigned. Cyril Burt's twin IQ correlations stayed
at 0.770, 0.771 and 0.771 in 1943, 1955 and 1966 despite more twins; he was accused of fraud,
which is still disputed.

## ch12-qrp
Questionable research practices (QRPs): choices made depending on what the data show, such as when
to stop collecting data, what to exclude, what to adjust for, which groups and outcomes to stress.
Simonsohn calls them researcher degrees of freedom; Gelman, the garden of forking paths. Activities
aimed at producing significance are called P-hacking. Exploratory studies may tweak freely;
confirmatory studies should follow a pre-specified, preferably public, protocol. Simonsohn's team
"showed" that listening to "When I'm Sixty-Four" made students younger (P < 0.05) by analysing
every way and adding subjects until something was significant: a demonstration of HARKing,
Hypothesizing After the Results are Known.

## ch12-survey
In a 2012 survey of 2,155 US academic psychologists, 2% admitted falsifying data, but 35% had
reported an unexpected finding as predicted from the start, 58% had collected more data after
checking significance, 67% had not reported all responses, and 94% admitted at least one
questionable practice.

## ch12-pipeline
Statistical evidence reaches the public through a pipeline: researchers, authorities, press
offices, journalists, editors and headlines; distortion can occur at each stage. Studies with
uninteresting or unwelcome results stay in the "file drawer", biasing the literature. Of 462 UK
university press releases in 2011, 40% had exaggerated advice, 33% exaggerated causal claims, 36%
exaggerated inference to humans from animal research, and most press exaggerations traced back to
the release. A study finding 10% carry a protective gene was reframed as "nine in ten people
carry a gene which increases the risk of high blood pressure".

## ch12-media
Questionable interpretation and communication practices in the media: stories against consensus;
promoting regardless of quality; no uncertainty; no context or trend; implying cause from
association; exaggerating importance; claiming support for a policy; framing to reassure or
frighten; neglecting conflicts of interest; vivid but uninformative graphics; giving only relative
and not absolute risks (almost universal). Writers seldom control headlines.

## ch12-tv
"Why Binge Watching Your TV Box-Sets Could Kill You" came from a relative risk of 2.5 for fatal
pulmonary embolism with over 5 hours of TV a night versus under 2.5 hours; the absolute rate in
the high group was 13 in 158,000 person-years, so you could expect to watch over 5 hours a night
for 12,000 years before the event.

## ch13-ovarian
A UK ovarian cancer screening trial randomized over 200,000 women from 2001. After about eleven
years the pre-specified primary analysis showed no significant reduction in ovarian cancer
deaths, and the authors reported that as their main result. Excluding women who already had
cancer at the start, multi-modal screening showed a significant 20% reduction (P = 0.02), and a
23% reduction appeared 7 to 14 years after randomization. The authors wrote that the trial's main
limitation was failing to anticipate the late effect of screening. Some media wrongly reported
that screening did not work at all.

## ch13-three-groups
Three groups must act: producers of statistics (do statistics better), communicators (journals,
press officers, journalists: communicate better) and audiences (public, policy-makers: check
better). A "reproducibility manifesto" urges pre-registration, better reporting, replication and
openness (the Open Science Framework). Exploratory and confirmatory studies should be clearly
distinguished.

## ch13-stories
Traditional stories want an emotional hit, a strong arc and a neat ending; science rarely gives
all three, tempting oversimplification. Good stories are true to the evidence and its
uncertainties. Christie Aschwanden of FiveThirtyEight decided against breast screening while a
friend with the same evidence chose it: personal values matter alongside the evidence.

## ch13-too-good
Suspect a result that seems too good to be true, such as a large effect in a small sample. A 2007
study claimed adolescents rated "very attractive" later had only 44% first-born boys, against the
usual 52%: statistically significant but, as Gelman noted, far too large to be plausible; only
outside knowledge reveals this.

## ch13-pcurve
If an intervention truly has no effect, P-values from studies of it are equally likely anywhere
between 0 and 1; real effects skew P-values toward 0. The P-curve looks at significant P-values: a
cluster just below 0.05 suggests massaging, and an even spread from 0 to 0.05 suggests no real
effect. It suggested the "too much choice is harmful" literature had substantial publication bias.

## ch13-trust
Onora O'Neill: do not seek to be trusted, demonstrate trustworthiness, which needs honesty,
competence and reliability, and "intelligent transparency": claims should be accessible,
intelligible, assessable and useable.

## ch13-ten-questions
Ten questions for a claim based on statistical evidence.
How trustworthy are the numbers? (1) How rigorously was the study done (design, wording,
pre-registration, representative sample, randomization, fair control group)? (2) What is the
statistical uncertainty (margins of error, confidence intervals, significance, sample size,
multiple comparisons, systematic bias)? (3) Is the summary appropriate (averages, variability,
relative and absolute risks)?
How trustworthy is the source? (4) How reliable is the source (conflicts of interest, peer review;
why does this source want me to hear this story)? (5) Is the story being spun (framing, extreme
anecdotes, misleading graphs, exaggerated headlines, big-sounding numbers)? (6) What am I not
being told? Perhaps the most important question: cherry-picked results, missing conflicting
information, no independent comment.
How trustworthy is the interpretation? (7) How does it fit with what else is known (context,
comparators, history, other studies, ideally a meta-analysis)? (8) What is the claimed
explanation (correlation v. causation, regression to the mean, non-significant read as "no
effect", confounding, attribution, prosecutor's fallacy)? (9) How relevant is it to the audience
(generalizability, special groups, mice to people)? (10) Is the claimed effect important
(practical size; be especially wary of "increased risk")?

## ch13-ethics
Data ethics covers fair and transparent algorithms, honest reproducible science, trustworthy
communication, privacy, consent and more; it is still developing outside government statistics.

## ch13-exit-poll
In the UK election of 8 June 2017, minutes after polls closed, David Firth, Jouni Kuha and John
Curtice predicted a hung parliament, greeted with incredulity. About 200 voters were interviewed
leaving each of 144 of about 40,000 polling stations (the same stations as before), asked how they
voted now and last time; a regression model let swing vary by area, then predicted each of about
600 constituencies (MRP). Predictions were at most four seats from the result for every party.
In 2015 they predicted the Liberal Democrats would fall from 57 seats to 10; Paddy Ashdown said
he would eat his hat; they won 8. The margin of error is said to be around 20 seats.

## ch13-summary
When faced with a claim based on statistical evidence, first feel whether it seems plausible.

## ch14-rules
Ten simple rules for effective statistical practice (from senior statisticians, with
Spiegelhalter's comments): methods should let data answer questions (ask why am I doing this);
signals always come with noise; plan ahead, really ahead; worry about data quality; analysis is
more than computation; keep it simple; provide assessments of variability (margins of error are
generally bigger than claimed); check your assumptions; when possible, replicate; make your
analysis reproducible.

## glossary-terms
Glossary definitions (back of book):
- absolute risk: the proportion of people in a defined group who experience an event within a
  specified period of time.
- relative risk: if the absolute risk among exposed people is p and among unexposed people q, the
  relative risk is p / q.
- average: a single representative value for a set of numbers, such as the mean, median or mode.
- mean (of a sample): the sum of the data-points divided by how many there are; for 3, 2, 1, 0, 1
  children reported by 5 people, (3 + 2 + 1 + 0 + 1)/5 = 7/5 = 1.4.
- median (of a sample): the value mid-way along the ordered data; for an even number of points,
  the average of the two middle points.
- mode (of a sample): the most common value.
- range: the maximum minus the minimum.
- inter-quartile range: the distance between the 25th and 75th percentiles.
- percentile (of a sample): the 70th percentile is the value 70% along the ordered data; the median
  is the 50th percentile.
- standard deviation: for reasonably symmetric data without long tails, most observations lie
  within two standard deviations of the mean.
- skewed distribution: highly asymmetric with a long tail, as with income or book sales; means and
  standard deviations can be very misleading for such distributions.
- Z-score: distance from the mean in standard deviations; a Z-score of 3 is a fairly extreme
  outlier.
- normal distribution: the probability of being more than one standard deviation below the mean
  is 0.16.
- odds: probability divided by one minus the probability; odds ratios are close to relative risks
  when risks are small but differ when absolute risks are much more than 20%.
- confounder: a variable associated with both a response and a predictor that may explain some of
  their apparent relationship; children's height and weight are strongly correlated, much of it
  explained by age.
- reverse causation: non-drinkers tend to have poorer health than moderate drinkers, at least
  partly because some gave up alcohol due to poor health.
- regression to the mean: a high or low observation is followed by a less extreme one, because part
  of the reason for the first extreme was chance, which is unlikely to repeat to the same extent.
- sensitivity: the proportion of positive cases correctly identified (true-positive rate).
- specificity: the proportion of negative cases correctly identified.
- false-positive: a negative case wrongly classified as positive.
- icon arrays: a display of frequencies using small images, such as of people.
- framing: the choice of how to express numbers, which can influence the impression given.
- practical significance: genuine importance; large studies can give results that are
  statistically but not practically significant.
- margin of error: a plausible range for a true population value, generally a 95% confidence
  interval, about ± 2 standard errors.
- standard error: the standard deviation of a sample mean; the population standard deviation
  divided by the square root of the sample size.
- independent events: the occurrence of A does not change the probability of B.
- probability rules: bounds (0 to 1), complement P(A) = 1 - P(NOT A), addition for mutually
  exclusive events, multiplication P(A AND B) = P(A | B)P(B), and P(A)P(B) when independent.
- intention to treat: analysing trial participants by the intervention they were supposed to get,
  whether or not they received it.
- blinding: single (patients do not know their treatment), double (those monitoring do not know),
  triple (analysts and monitors do not know which label is the new treatment).
- placebo: a dummy treatment, such as a sugar pill disguised to look like the treatment.
- case-control study: people with a disease matched with people without it and their histories
  compared; can only estimate relative risks.
- prospective cohort study: people identified, measured and followed up; lengthy and expensive.
- meta-analysis: a formal method for combining results from multiple studies.
- signal and the noise: data combine a signal of interest with random noise; the challenge is not
  to mistake noise for signal.
- wisdom of crowds: a group summary is closer to the truth than most individuals.

## notes-footnotes
Footnotes and endnotes (read in full):
- Incomes: three people earning £400, £500 and £600 a week have mean and median £500. Two people
  earning £5,000 walk in: the mean shoots up to £11,500/5 = £2,300, while the median hardly moves,
  to £600.
- An 18% relative increase over 6% is strictly 6% x 1.18 = 7.08%, rounded to 7%.
- Bacon table: non-bacon eaters 6%, 6 out of 100, 1 in 16, odds 6/94; daily bacon eaters 7%, 7 out
  of 100, 1 in 14, odds 7/93. Absolute risk difference 1 in 100; relative risk 1.18; number needed
  to treat 100; odds ratio 1.18.
- Jelly beans: mean 2,408, median 1,775, mode 10,000, range 219 to 31,337, inter-quartile range
  1,109 to 2,599, standard deviation 2,422.
- Natsal-3, ages 35-44, lifetime partners: men mean 14.3, median 8, mode 1; women mean 8.5, median
  5, mode 1.
- Heart Protection Study: heart attacks 11.8% placebo v 8.7% statin (27% relative reduction, 95%
  interval 21% to 33%); strokes 5.7% v 4.3% (25%); death from any cause 14.7% v 12.9% (13%, interval
  6% to 19%, P = 0.0003). 10,267 people on placebo, 10,269 on statin.
- Spiegelhalter's own statin: about a 13% ten-year chance of heart attack or stroke, reduced by a
  factor of about 0.75 x 0.75 = 0.56 (his LDL fell 2 mmol/L), to about 7%.
- The Chevalier's error: he thought four throws at 1/6 each gave 4 x 1/6 = 2/3. By that reasoning
  12 throws would give 12/6 = 2, which is impossible. Correct: the chance of four non-sixes in a
  row is (5/6) x (5/6) x (5/6) x (5/6) = 0.48 (multiplication rule), so winning is 1 - 0.48 = 0.52
  (complement rule). Finding the chance of losing first is a common trick. He was adding
  probabilities of events that were not mutually exclusive.
- Two trials of a useless drug: the chance at least one is significant is 1 - 0.95 x 0.95 = 0.0975,
  about 0.10.
- Margin of error is at most ± 1/√n (as a proportion); 95% intervals are more precisely ± 1.96
  standard errors.
- The standard error of an average of independent observations is the population standard
  deviation divided by the square root of the sample size.
- Strictly, a 95% confidence interval does not mean a 95% probability that this particular interval
  contains the true value, though people often say so.
- Mistaking the probability of A given B for B given A is also called "the law of the transposed
  conditional".
- Galton's crowd: a 1907 correspondent to Nature claimed the mean would have been closer than the
  median.
- Logarithm: the log of 1,000 is 3 since 10^3 = 1,000; log scales suit relative errors.
- The "Groucho principle": because stories pass through filters that encourage distortion, the
  very fact you are hearing a statistical claim is a reason to doubt it.
- Richard III table: radiocarbon 1.8, age and sex 5.3, scoliosis 212, post-mortem wounds 42, mtDNA
  478, Y chromosome not matching 0.16; combined 6.5 million (the text says 6.7 million). Court scale
  for likelihood ratios: 1-10 weak, 10-100 moderate, 100-1,000 moderately strong, 1,000-10,000
  strong, 10,000-100,000 very strong, 100,000-1,000,000 extremely strong.
- Kass and Raftery: Bayes factor 1-3 not worth more than a bare mention, 3-20 positive, 20-150
  strong, over 150 very strong.
- Homicide days 2014-16: 0 a day observed 259 (expected 267.1); 1: 387 (376.8); 2: 261 (265.9); 3:
  131 (125.0); 4: 40 (44.1); 5: 13 (12.4); 6 or more: 3 (3.6).
- Exit polls, predicted v actual Conservative seats: 2010 307 v 307; 2015 316 v 331; 2017 314 v 318.
- Typo caution: the ebook's HPS table prints "P > 0.0001" for heart attacks and strokes, which must
  mean P < 0.0001 (the text says about 1 in 3 million for heart attacks). Don't cite that cell.

## notes-tables
Tables printed in the back of the ebook (read in full):
- Children's heart surgery 2012-2015, survival to 30 days, hospitals in order of number of
  operations: London Harley Street 98.8% (418 operations), Leicester 97.7% (607), Newcastle 97.8%
  (668), Glasgow 96.3% (760), Southampton 98.3% (829), Bristol 98.3% (835), Dublin 97.7% (983),
  Leeds 97.9% (1,038), London Brompton 98.3% (1,094), Liverpool 98.2% (1,132), London Evelina
  97.1% (1,220), Birmingham 97.5% (1,457), London Great Ormond Street 99.0% (1,892). Total 98.0%
  of 12,933 (263 deaths).
- Natsal-3, ages 35-44, lifetime partners: men range 0 to 500, inter-quartile range 4 to 18,
  standard deviation 24.2; women range 0 to 550, inter-quartile range 3 to 10, standard deviation
  19.7.
- Samples from the 796 Natsal-3 men: mean partners 21.1 for the first 10 (95% bootstrap interval
  10.4 to 34.6), 18.8 for 50 (12.2 to 27.2), 15.4 for 200 (12.7 to 18.6), 14.9 for all 796 (13.4
  to 16.6). Medians 12, 9, 8 and 8.
- Heart Protection Study relative reductions with statins, with standard errors and 95% intervals:
  heart attacks 27% (SE 4%, 21% to 33%); strokes 25% (SE 5%, 15% to 34%); death from any cause 13%
  (SE 4%, 6% to 19%, P = 0.0003).
- Titanic classification tree, test set: accuracy (228 + 104)/412 = 81%, sensitivity 104/139 =
  75%, specificity 228/273 = 84%.
- Arm-crossing: left arm on top 5 women, 17 men (22); right arm on top 9 women, 23 men (32); 14
  women and 40 men. Expected left-armed women under no association: 14 x 22/54 = 5.7.
