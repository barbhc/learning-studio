# The Eighty Five Percent Rule for optimal learning

Robert C. Wilson, Amitai Shenhav, Mark Straccia, Jonathan D. Cohen. Nature Communications
2019;10:4646, published 5 November 2019. doi:10.1038/s41467-019-12552-4. PubMed 31690723, full
text PMC6831579. The 2019 modelling study the book cites in Learning Protocol 3. Read in full from
PubMed Central on 9 December 2026.

## method
A mathematical analysis of learning algorithms that improve by gradient descent on their error
rate, for binary classification tasks (sorting things into one of two classes), tested in
simulations: a one-layer perceptron, a two-layer neural network classifying handwritten digits,
and a model of how monkeys learn a dot-motion task. No people were studied.

## results
Learning was fastest when training was kept at an error rate of about 15.87 percent: "the optimal
training accuracy is about 85%". Training at that level was exponentially faster than training at
a fixed difficulty. The figure shifts with the kind of noise assumed: 82 or 75 percent under other
noise models. The authors link it to the intuition that tasks should be "neither too easy nor too
hard", and to the state of flow.

## limitations
The result holds for two-choice tasks and gradient-based learners; "our assumptions may not always
be met" in more complex cases, other learners (such as an ideal Bayesian learner) show no sweet
spot, and testing it in people is "an important direction for future work".
