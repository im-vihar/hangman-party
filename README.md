<p align="center"><picture><source media="(prefers-color-scheme: light)" srcset="assets/wordmark-light.png"><img src="assets/wordmark.png" width="420" alt="hangman party"></picture></p>

<p align="center"><img src="assets/screenshot.png" alt="a round of hangman party with 3 people and chat open"></p>

<p align="center">hangman with online multiplayer and fun custom gamemodes. fun for the groupchat and a classroom.</p>

## modes

- race: everyone gets the same word, first one to get it wins the round. wrong guesses cost points
- together: you all share 6 lives and you can't guess twice in a row
- one brain: everyone picks a letter in secret and the most picked one gets guessed. you share 6 lives
- stump them: take turns picking the word, you get points when they guess wrong. if nobody gets it you get 0
- heist: two sides write a word for each other. first side to crack theirs gets the point, and if your guy dies they get it

## features

- boss fight: turn it on and the game ends with one huge word. everyone guesses at once and every letter knocks some of its health off
- word of the day: one word a day, same for everyone
- play alone with random words, or against a bot. no timer and no room needed
- bots: easy, normal or hard. add them to a room or play one on your own. they only see what you see, so they have to work the word out too
- room codes are 4 numbers. name your room, or make it public so it shows up on everyone's start screen
- 380 words built in, or type in your own words and names
- the host can pick the word every round
- board mode for a tv or class computer: that screen just shows everyone's progress and the scores, and up to 30 people can join
- last words: when you die you get 5 seconds to type something, and it hangs over you until you die again
- everyone on a rope swings around properly. grab someone and throw them
- chat, and you can see when someone's typing. the host can turn it off, or turn on censor mode for bad words and names
- the host can kick people, skip a word or make someone else host (click the crown)
- if the host leaves the next person takes over. if you refresh you go back into the same game
- start menu is inspired by neovim, so j/k and the letter shortcuts work

## run

```
python -m http.server
```

then open localhost:8000. open it in two tabs to test multiplayer.

## how it works

plain html, css and js, no backend. peerjs connects browsers directly. guesses go to host, host sends them out in order, every browser runs same rules. everyone has full game state, so someone else can take over if host leaves.
tbh 2048 duels was simple with 2 people, but sending and recieving data between multiple people (handling 30 users) was hard and was the main reason for so much time.

the word filter is from my 2048 duels and the word list is [better-profane-words](https://github.com/awdev1/better-profane-words) ([GPL-3.0](js/profane-words.LICENSE)).

## ai usage
ai was used for 
- ~~creation of the logo~~ (now drawn by me in mspaint)
- a few of the animations
- minorly in messages or text shown to the user (e.g this screen description in host panel)
- assistance in the peer js implementation
- a little bit of bot logic
- picking of the fonts
- setting up the users and messages for the showcase screenshots

otherwise 80% - 90% of the code is human written.

made by [vihar modugula](https://vihar.cc)
