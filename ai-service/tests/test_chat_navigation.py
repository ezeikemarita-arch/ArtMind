import unittest

from src.chat import create_reply, navigation_guidance


class FakeChatConnection:
    def execute(self, sql, params=None):
        self._sql = sql
        return self

    def fetchall(self):
        if "FROM artists" in self._sql:
            return []
        if "SELECT DISTINCT style" in self._sql:
            return [{"style": "De Stijl"}, {"style": "Impressionism"}]
        return [{
            "id": "p1",
            "title": "Composition with Red, Yellow, and Blue",
            "artist_name": "Piet Mondrian",
            "category": "Abstract",
            "style": "De Stijl",
            "medium": "Oil",
            "surface": "Canvas",
            "image_url": "/api/paintings/p1/image",
            "popularity": 90,
        }]


class ChatNavigationTests(unittest.TestCase):
    def test_dashboard_question_returns_internal_navigation_link(self):
        reply = navigation_guidance("How do I open my dashboard?")

        self.assertEqual(reply["links"], [{"label": "Dashboard", "path": "/dashboard"}])
        self.assertIn("recently viewed", reply["answer"])

    def test_search_question_is_not_mistaken_for_navigation(self):
        self.assertIsNone(navigation_guidance("How do I find oil paintings?"))

    def test_prd_abstract_blue_search_returns_paintings(self):
        reply = create_reply(
            FakeChatConnection(),
            "Show me modern abstract paintings with blue color themes",
        )
        self.assertEqual(len(reply["paintings"]), 1)
        self.assertEqual(reply["paintings"][0]["title"], "Composition with Red, Yellow, and Blue")


if __name__ == "__main__":
    unittest.main()
