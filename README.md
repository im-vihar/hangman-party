# hangman party

online hangman with your friends. make a room, send them the link and play.

![playing a round with chat open](screenshot.jpg)

## features

- race: everyone gets the same word, first one to get it wins the round. you lose points for wrong guesses
- together: you all share 6 lives and you can't guess twice in a row
- stump them: take turns picking the word, you get points when they guess wrong. if nobody gets it you get 0
- rooms are 4 numbers and you can name them. make yours public and it shows up on everyone's start screen
- up to 8 people, works alone too
- 380 words: animals, tech, food, aussie and hard. it tells you what the word means after
- the host gets a crown. click it to kick people, skip a word, end the game or make someone else host
- if the host leaves the next person becomes host and the game keeps going
- if you refresh or your wifi drops you go back into the same game
- chat, no filter. you can see when someone's typing
- start menu is copied from neovim, so j/k and the letter shortcuts work
- sounds, a podium at the end, stats
- works on phones. on a computer you can just type, enter opens chat

## how it works

it's one html file with plain js, no backend. browsers connect to each other with [peerjs](https://peerjs.com). guesses go to the host, the host sends them to everyone in the same order and every browser runs the same rules on them. so everyone has a full copy of the game, that's how someone else can take over if the host leaves.

## run it

```
python -m http.server
```

then open localhost:8000. open it in two tabs to test multiplayer.

by vihar modugula
