import pyttsx3

class SafePathAudio:

    def __init__(self):
        self.engine = pyttsx3.init()

        self.engine.setProperty("rate", 155)
        self.engine.setProperty("volume", 1.0)

    def speak(self, message):
        print("SafePath Assistant:", message)
        self.engine.say(message)
        self.engine.runAndWait()

    def emergency_alert(self):
        self.speak(
            "Emergency detected. "
            "Please remain calm. "
            "SafePath is calculating an evacuation route."
        )

    def location_update(self, location):
        self.speak(
            "Your current simulated location is " + location
        )

    def give_direction(self, direction):
        self.speak(direction)

    def announce_exit(self, exit_name):
        self.speak(
            "A safe exit is available at " + exit_name
        )


# Test the audio assistant
if __name__ == "__main__":

    assistant = SafePathAudio()

    assistant.speak(
        "Welcome to SafePath. "
        "Your audio navigation assistant is ready."
    )

    assistant.emergency_alert()

    assistant.location_update("Computer Laboratory")

    assistant.give_direction(
        "Please proceed towards the main corridor."
    )

    assistant.announce_exit("Exit A")
    
