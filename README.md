# hangman party

online hangman with your friends. make a room, send the link, try not to hang.

![everyone hanging off the same beam](screenshot.jpg)

## features

- race: everyone gets the same word, first one to get it takes the round. wrong guesses cost you points
- together: one word, six lives between all of you, no guessing twice in a row
- stump them: take turns picking a word. you get points for wrong guesses, but nothing if nobody gets it
- up to 8 people, or just you if they're all asleep
- 380 words: animals, tech, food, aussie, hard. you find out what the weird ones mean after
- the host gets a crown. click it to kick people, skip a word, end the game or make someone else host
- host leaves? the next person takes over and the game keeps going
- refresh or lose wifi and you're put back where you were
- chat, no filter because they're your friends
- start menu works like neovim: j/k, enter, or just press the letter
- sounds, podium, stats (including the letter that keeps getting you)
- works on phones, or play with your keyboard, enter jumps to chat

## how it works

one html file, plain js, no build, no backend. browsers talk to each other with [peerjs](https://peerjs.com). the host puts everyone's guesses in order, and every browser plays them back through the same rules, so everyone already has the whole game when the host disappears.

## run it

```
python -m http.server
```

then open localhost:8000. two tabs count as two people.

by vihar modugula
