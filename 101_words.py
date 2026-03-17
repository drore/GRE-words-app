import csv


def read_words_from_csv(file_path):
    """Read words from a CSV file and return them as a list.

    Skips the header row. Assumes the word is in the first column.

    Args:
        file_path: Path to the CSV file.

    Returns:
        A list of word strings, or an empty list on error.
    """
    words = []
    try:
        with open(file_path, mode='r', encoding='utf-8') as file:
            reader = csv.reader(file)
            next(reader, None)  # Skip header row
            for row in reader:
                if row:  # Ensure the row is not empty
                    words.append(row[0])
    except FileNotFoundError:
        print(f"Error: The file {file_path} was not found.")
    except Exception as e:
        print(f"An error occurred: {e}")

    return words


def main():
    """Read and display all GRE words from the CSV file."""
    file_path = '101_words_GRE.csv'
    print("\n=== GRE Words List ===\n")

    try:
        with open(file_path, mode='r', encoding='utf-8') as file:
            reader = csv.reader(file)
            next(reader, None)  # Skip header row
            for i, row in enumerate(reader, 1):
                if len(row) >= 3:  # Expecting: word, meaning, sentence
                    word = row[0]
                    meaning = row[1]
                    sentence = row[2]

                    print(f"{i}. {word.upper()}")
                    print(f"   Meaning: {meaning}")
                    print(f"   Example: {sentence}")
                    print()  # Empty line between entries
    except Exception as e:
        print(f"Error reading CSV file: {e}")


if __name__ == "__main__":
    main()