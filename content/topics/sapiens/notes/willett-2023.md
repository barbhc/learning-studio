# A high-performance speech neuroprosthesis

Francis R. Willett and others, last author Jaimie M. Henderson (Stanford University, BrainGate2 pilot clinical trial). Nature 620 (31 August 2023): 1031–1036, published online 23 August 2023. DOI 10.1038/s41586-023-06377-x; PMC10468393. Open access (CC BY). Bears on Sapiens chapter 20: the claim that scientists are working to turn the brain signals of locked-in patients into words, and toward brain-computer interfaces. Read in full (abstract, main text, Figures 1 to 4, Table 1, discussion, data availability, competing interests, Extended Data Figures 1 to 8 captions) from the Nature PDF, on 12 December 2026. The online-only Methods section and supplementary videos were not in the PDF and were not read.

## abstract
Four microelectrode arrays recorded single-neuron activity in a woman (T12) who can no longer speak intelligibly because of ALS. She "achieved a 9.1% word error rate on a 50-word vocabulary" and a 23.8 per cent word error rate on a 125,000-word vocabulary, which the authors call the first successful large-vocabulary decoding. Her attempted speech was decoded at 62 words per minute, 3.4 times the previous record, and "begins to approach the speed of natural conversation" (160 words per minute).

## neural representation, figure 1
Two arrays were placed in area 6v (ventral premotor cortex) and two in area 44 (part of Broca's area). From 6v, a simple classifier identified 33 face movements with 92 per cent accuracy, 39 phonemes with 62 per cent and 50 words with 94 per cent. Area 44 held little or no such information (below 12 per cent).

## real-time decoding, figure 2 and table 1
A recurrent neural network turned neural activity into phoneme probabilities every 80 ms, and a language model chose the likeliest words. Training used 10,850 sentences in total. Silent mouthing worked almost as well (11.2 and 24.7 per cent word error rates). Offline, a better language model cut the large-vocabulary error rate to 17.4 per cent, and 11.8 per cent with test sentences closer in time to training.

## preserved representation, figure 3
The neural code for phonemes still mirrored how they are articulated, years after paralysis (correlation 0.61 with articulography of a speaking person).

## design considerations, figure 4
Doubling the number of electrodes nearly halved the error rate. With no retraining on the test day, the error rate was 30 per cent.

## discussion and limits
The authors stress it is a proof of concept with one participant, and "it does not yet constitute a complete, clinically viable system". A 24 per cent word error rate "is probably not yet sufficiently low for everyday use" (compared with 4 to 5 per cent for state-of-the-art speech-to-text systems). The decoder needs daily recalibration, implant longevity must be shown, and results must be confirmed in more people, including those with more profound weakness. Several authors consult for Neuralink and other BCI companies.
