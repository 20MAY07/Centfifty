import java.util.Random;
import java.util.Scanner;

public class HangmanGame {
    // Hangman stages
    private static final String[] stages = {
        """
           --------
           |      |
           |      
           |      
           |      
           |     
        -----
        """,
        """
           --------
           |      |
           |      O
           |      
           |      
           |     
        -----
        """,
        """
           --------
           |      |
           |      O
           |      |
           |      
           |     
        -----
        """,
        """
           --------
           |      |
           |      O
           |     /|
           |      
           |     
        -----
        """,
        """
           --------
           |      |
           |      O
           |     /|\\
           |      
           |     
        -----
        """,
        """
           --------
           |      |
           |      O
           |     /|\\
           |     / 
           |     
        -----
        """,
        """
           --------
           |      |
           |      O
           |     /|\\
           |     / \\
           |     
        -----
        """
    };

    // Word list for the game
    private static final String[] wordList = {
        "python", "java", "javascript", "hangman", "programming", "developer", "algorithm"
    };

    public static void main(String[] args) {
        playHangman();
    }

    public static void playHangman() {
        System.out.println("Welcome to the Hangman Game!");
        Scanner scanner = new Scanner(System.in);
        Random random = new Random();

        String chosenWord = wordList[random.nextInt(wordList.length)];
        int wordLength = chosenWord.length();
        char[] display = new char[wordLength];
        for (int i = 0; i < wordLength; i++) {
            display[i] = '_';
        }

        int lives = 6;
        boolean endOfGame = false;

        while (!endOfGame) {
            System.out.print("\nGuess a letter: ");
            String guessInput = scanner.nextLine().toLowerCase();

            if (guessInput.length() != 1) {
                System.out.println("Please enter only one letter!");
                continue;
            }

            char guess = guessInput.charAt(0);

            // Check if already guessed
            boolean alreadyGuessed = false;
            for (char c : display) {
                if (c == guess) {
                    alreadyGuessed = true;
                    break;
                }
            }
            if (alreadyGuessed) {
                System.out.println("You've already guessed '" + guess + "'.");
                continue;
            }

            boolean found = false;
            for (int i = 0; i < wordLength; i++) {
                if (chosenWord.charAt(i) == guess) {
                    display[i] = guess;
                    found = true;
                }
            }

            if (!found) {
                System.out.println("Wrong guess! You lost a life.");
                lives--;
            }

            // Display current stage
            System.out.println(stages[6 - lives]);

            // Display current progress
            for (char c : display) {
                System.out.print(c + " ");
            }
            System.out.println();

            // Check win condition
            if (new String(display).equals(chosenWord)) {
                System.out.println("\nCongratulations! You won! 🎉");
                endOfGame = true;
            }

            // Check lose condition
            if (lives == 0) {
                System.out.println("\nGame Over! The word was: " + chosenWord);
                endOfGame = true;
            }
        }
        scanner.close();
    }
}