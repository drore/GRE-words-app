import csv

def read_words_from_csv(file_path):
    """Reads words from a CSV file and returns them as a list."""
    words = []
    try:
        with open(file_path, mode='r', encoding='utf-8') as file:
            reader = csv.reader(file)
            for row in reader:
                if row:  # Ensure the row is not empty
                    words.append(row[0])  # Assuming the word is in the first column
    except FileNotFoundError:
        print(f"Error: The file {file_path} was not found.")
    except Exception as e:
        print(f"An error occurred: {e}")
    
    return words

def main():
    file_path = '101_words_GRE.csv'  # Replace with your CSV file path
    words = read_words_from_csv(file_path)
    print("\n=== GRE Words List ===\n")
    
    try:
        with open(file_path, mode='r', encoding='utf-8') as file:
            reader = csv.reader(file)
            for i, row in enumerate(reader, 1):
                if len(row) >= 3:  # Assuming CSV has word, meaning and sentence columns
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