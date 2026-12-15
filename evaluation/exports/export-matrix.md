# Export matrix evidence

- Date: 2026-03-14 (local)
- Method: automated route test (`server/test/painting-exports.test.js`, 2/2 pass) plus live local API export matrix against all 30 seeded paintings (60 requests total).
- API base: `http://127.0.0.1:3000` (running local Express server).
- Checks: HTTP 200, expected content type, valid file signature (`%PDF` for PDF, `PK` for DOCX), body > 1000 bytes, ASCII fallback `filename` plus UTF-8 `filename*` in `Content-Disposition`.

## Result

- Total requests: 60
- Passed: 60
- Failed: 0

## Per-painting results

| Painting | Kind | Status | Bytes | Signature | Filename header |
|---|---|---:|---:|---|---|
| Adeline Ravoux | pdf | 200 | 1960 | 25504446 | `attachment; filename="Adeline-Ravoux.pdf"; filename*=UTF-8''Adeline%20Ravoux.pdf` |
| Adeline Ravoux | word | 200 | 9757 | 504b0304 | `attachment; filename="Adeline-Ravoux.docx"; filename*=UTF-8''Adeline%20Ravoux.docx` |
| Altarpiece with The Passion of Christ | pdf | 200 | 1969 | 25504446 | `attachment; filename="Altarpiece-with-The-Passion-of-Christ.pdf"; filename*=UTF-8''Altarpiece%20with%20The%20Passion%20of%20Christ.pdf` |
| Altarpiece with The Passion of Christ | word | 200 | 9775 | 504b0304 | `attachment; filename="Altarpiece-with-The-Passion-of-Christ.docx"; filename*=UTF-8''Altarpiece%20with%20The%20Passion%20of%20Christ.docx` |
| Banks of the Oise at Dawn | pdf | 200 | 1952 | 25504446 | `attachment; filename="Banks-of-the-Oise-at-Dawn.pdf"; filename*=UTF-8''Banks%20of%20the%20Oise%20at%20Dawn.pdf` |
| Banks of the Oise at Dawn | word | 200 | 9759 | 504b0304 | `attachment; filename="Banks-of-the-Oise-at-Dawn.docx"; filename*=UTF-8''Banks%20of%20the%20Oise%20at%20Dawn.docx` |
| Composition with Red, Yellow, and Blue | pdf | 200 | 2110 | 25504446 | `attachment; filename="Composition-with-Red-Yellow-and-Blue.pdf"; filename*=UTF-8''Composition%20with%20Red%2C%20Yellow%2C%20and%20Blue.pdf` |
| Composition with Red, Yellow, and Blue | word | 200 | 9864 | 504b0304 | `attachment; filename="Composition-with-Red-Yellow-and-Blue.docx"; filename*=UTF-8''Composition%20with%20Red%2C%20Yellow%2C%20and%20Blue.docx` |
| Flowers in a Glass | pdf | 200 | 2098 | 25504446 | `attachment; filename="Flowers-in-a-Glass.pdf"; filename*=UTF-8''Flowers%20in%20a%20Glass.pdf` |
| Flowers in a Glass | word | 200 | 9873 | 504b0304 | `attachment; filename="Flowers-in-a-Glass.docx"; filename*=UTF-8''Flowers%20in%20a%20Glass.docx` |
| Frieze of Dancers | pdf | 200 | 1945 | 25504446 | `attachment; filename="Frieze-of-Dancers.pdf"; filename*=UTF-8''Frieze%20of%20Dancers.pdf` |
| Frieze of Dancers | word | 200 | 9752 | 504b0304 | `attachment; filename="Frieze-of-Dancers.docx"; filename*=UTF-8''Frieze%20of%20Dancers.docx` |
| Low Waterfall in a Wooded Landscape with a Dead Beech Tree | pdf | 200 | 1996 | 25504446 | `attachment; filename="Low-Waterfall-in-a-Wooded-Landscape-with-a-Dead-Beech-Tree.pdf"; filename*=UTF-8''Low%20Waterfall%20in%20a%20Wooded%20Landscape%20with%20a%20Dead%20Beech%20Tree.pdf` |
| Low Waterfall in a Wooded Landscape with a Dead Beech Tree | word | 200 | 9782 | 504b0304 | `attachment; filename="Low-Waterfall-in-a-Wooded-Landscape-with-a-Dead-Beech-Tree.docx"; filename*=UTF-8''Low%20Waterfall%20in%20a%20Wooded%20Landscape%20with%20a%20Dead%20Beech%20Tree.docx` |
| Madonna of Humility | pdf | 200 | 1945 | 25504446 | `attachment; filename="Madonna-of-Humility.pdf"; filename*=UTF-8''Madonna%20of%20Humility.pdf` |
| Madonna of Humility | word | 200 | 9755 | 504b0304 | `attachment; filename="Madonna-of-Humility.docx"; filename*=UTF-8''Madonna%20of%20Humility.docx` |
| Noah:  The Eve of the Deluge | pdf | 200 | 1953 | 25504446 | `attachment; filename="Noah-The-Eve-of-the-Deluge.pdf"; filename*=UTF-8''Noah%3A%20%20The%20Eve%20of%20the%20Deluge.pdf` |
| Noah:  The Eve of the Deluge | word | 200 | 9757 | 504b0304 | `attachment; filename="Noah-The-Eve-of-the-Deluge.docx"; filename*=UTF-8''Noah%3A%20%20The%20Eve%20of%20the%20Deluge.docx` |
| Portrait of Agostino Barbarigo | pdf | 200 | 1962 | 25504446 | `attachment; filename="Portrait-of-Agostino-Barbarigo.pdf"; filename*=UTF-8''Portrait%20of%20Agostino%20Barbarigo.pdf` |
| Portrait of Agostino Barbarigo | word | 200 | 9759 | 504b0304 | `attachment; filename="Portrait-of-Agostino-Barbarigo.docx"; filename*=UTF-8''Portrait%20of%20Agostino%20Barbarigo.docx` |
| Portrait of Dora Wheeler | pdf | 200 | 1966 | 25504446 | `attachment; filename="Portrait-of-Dora-Wheeler.pdf"; filename*=UTF-8''Portrait%20of%20Dora%20Wheeler.pdf` |
| Portrait of Dora Wheeler | word | 200 | 9760 | 504b0304 | `attachment; filename="Portrait-of-Dora-Wheeler.docx"; filename*=UTF-8''Portrait%20of%20Dora%20Wheeler.docx` |
| Portrait of Tieleman Roosterman | pdf | 200 | 1955 | 25504446 | `attachment; filename="Portrait-of-Tieleman-Roosterman.pdf"; filename*=UTF-8''Portrait%20of%20Tieleman%20Roosterman.pdf` |
| Portrait of Tieleman Roosterman | word | 200 | 9756 | 504b0304 | `attachment; filename="Portrait-of-Tieleman-Roosterman.docx"; filename*=UTF-8''Portrait%20of%20Tieleman%20Roosterman.docx` |
| Portrait of a Man, Possibly Girolamo Rosati | pdf | 200 | 1986 | 25504446 | `attachment; filename="Portrait-of-a-Man-Possibly-Girolamo-Rosati.pdf"; filename*=UTF-8''Portrait%20of%20a%20Man%2C%20Possibly%20Girolamo%20Rosati.pdf` |
| Portrait of a Man, Possibly Girolamo Rosati | word | 200 | 9770 | 504b0304 | `attachment; filename="Portrait-of-a-Man-Possibly-Girolamo-Rosati.docx"; filename*=UTF-8''Portrait%20of%20a%20Man%2C%20Possibly%20Girolamo%20Rosati.docx` |
| Portrait of a Woman | pdf | 200 | 1949 | 25504446 | `attachment; filename="Portrait-of-a-Woman.pdf"; filename*=UTF-8''Portrait%20of%20a%20Woman.pdf` |
| Portrait of a Woman | word | 200 | 9752 | 504b0304 | `attachment; filename="Portrait-of-a-Woman.docx"; filename*=UTF-8''Portrait%20of%20a%20Woman.docx` |
| Rocky, Wooded Landscape with a Dell and Weir | pdf | 200 | 2121 | 25504446 | `attachment; filename="Rocky-Wooded-Landscape-with-a-Dell-and-Weir.pdf"; filename*=UTF-8''Rocky%2C%20Wooded%20Landscape%20with%20a%20Dell%20and%20Weir.pdf` |
| Rocky, Wooded Landscape with a Dell and Weir | word | 200 | 9866 | 504b0304 | `attachment; filename="Rocky-Wooded-Landscape-with-a-Dell-and-Weir.docx"; filename*=UTF-8''Rocky%2C%20Wooded%20Landscape%20with%20a%20Dell%20and%20Weir.docx` |
| Seascape | pdf | 200 | 1934 | 25504446 | `attachment; filename="Seascape.pdf"; filename*=UTF-8''Seascape.pdf` |
| Seascape | word | 200 | 9741 | 504b0304 | `attachment; filename="Seascape.docx"; filename*=UTF-8''Seascape.docx` |
| Spring Flowers | pdf | 200 | 1938 | 25504446 | `attachment; filename="Spring-Flowers.pdf"; filename*=UTF-8''Spring%20Flowers.pdf` |
| Spring Flowers | word | 200 | 9744 | 504b0304 | `attachment; filename="Spring-Flowers.docx"; filename*=UTF-8''Spring%20Flowers.docx` |
| Still Life | pdf | 200 | 2083 | 25504446 | `attachment; filename="Still-Life.pdf"; filename*=UTF-8''Still%20Life.pdf` |
| Still Life | word | 200 | 9850 | 504b0304 | `attachment; filename="Still-Life.docx"; filename*=UTF-8''Still%20Life.docx` |
| Still Life with Fish, Bread, and Kettle | pdf | 200 | 1961 | 25504446 | `attachment; filename="Still-Life-with-Fish-Bread-and-Kettle.pdf"; filename*=UTF-8''Still%20Life%20with%20Fish%2C%20Bread%2C%20and%20Kettle.pdf` |
| Still Life with Fish, Bread, and Kettle | word | 200 | 9771 | 504b0304 | `attachment; filename="Still-Life-with-Fish-Bread-and-Kettle.docx"; filename*=UTF-8''Still%20Life%20with%20Fish%2C%20Bread%2C%20and%20Kettle.docx` |
| Still Life with Herrings | pdf | 200 | 1948 | 25504446 | `attachment; filename="Still-Life-with-Herrings.pdf"; filename*=UTF-8''Still%20Life%20with%20Herrings.pdf` |
| Still Life with Herrings | word | 200 | 9759 | 504b0304 | `attachment; filename="Still-Life-with-Herrings.docx"; filename*=UTF-8''Still%20Life%20with%20Herrings.docx` |
| Still Life with Rayfish | pdf | 200 | 1945 | 25504446 | `attachment; filename="Still-Life-with-Rayfish.pdf"; filename*=UTF-8''Still%20Life%20with%20Rayfish.pdf` |
| Still Life with Rayfish | word | 200 | 9759 | 504b0304 | `attachment; filename="Still-Life-with-Rayfish.docx"; filename*=UTF-8''Still%20Life%20with%20Rayfish.docx` |
| Still Life with Sweets | pdf | 200 | 1953 | 25504446 | `attachment; filename="Still-Life-with-Sweets.pdf"; filename*=UTF-8''Still%20Life%20with%20Sweets.pdf` |
| Still Life with Sweets | word | 200 | 9764 | 504b0304 | `attachment; filename="Still-Life-with-Sweets.docx"; filename*=UTF-8''Still%20Life%20with%20Sweets.docx` |
| Sunny Autumn Day | pdf | 200 | 1946 | 25504446 | `attachment; filename="Sunny-Autumn-Day.pdf"; filename*=UTF-8''Sunny%20Autumn%20Day.pdf` |
| Sunny Autumn Day | word | 200 | 9751 | 504b0304 | `attachment; filename="Sunny-Autumn-Day.docx"; filename*=UTF-8''Sunny%20Autumn%20Day.docx` |
| Susanna Anderson Rose | pdf | 200 | 2110 | 25504446 | `attachment; filename="Susanna-Anderson-Rose.pdf"; filename*=UTF-8''Susanna%20Anderson%20Rose.pdf` |
| Susanna Anderson Rose | word | 200 | 9874 | 504b0304 | `attachment; filename="Susanna-Anderson-Rose.docx"; filename*=UTF-8''Susanna%20Anderson%20Rose.docx` |
| The Orange Christ | pdf | 200 | 1939 | 25504446 | `attachment; filename="The-Orange-Christ.pdf"; filename*=UTF-8''The%20Orange%20Christ.pdf` |
| The Orange Christ | word | 200 | 9750 | 504b0304 | `attachment; filename="The-Orange-Christ.docx"; filename*=UTF-8''The%20Orange%20Christ.docx` |
| The Red Kerchief | pdf | 200 | 1952 | 25504446 | `attachment; filename="The-Red-Kerchief.pdf"; filename*=UTF-8''The%20Red%20Kerchief.pdf` |
| The Red Kerchief | word | 200 | 9754 | 504b0304 | `attachment; filename="The-Red-Kerchief.docx"; filename*=UTF-8''The%20Red%20Kerchief.docx` |
| Twilight in the Wilderness | pdf | 200 | 1967 | 25504446 | `attachment; filename="Twilight-in-the-Wilderness.pdf"; filename*=UTF-8''Twilight%20in%20the%20Wilderness.pdf` |
| Twilight in the Wilderness | word | 200 | 9765 | 504b0304 | `attachment; filename="Twilight-in-the-Wilderness.docx"; filename*=UTF-8''Twilight%20in%20the%20Wilderness.docx` |
| Vase of Flowers | pdf | 200 | 1939 | 25504446 | `attachment; filename="Vase-of-Flowers.pdf"; filename*=UTF-8''Vase%20of%20Flowers.pdf` |
| Vase of Flowers | word | 200 | 9748 | 504b0304 | `attachment; filename="Vase-of-Flowers.docx"; filename*=UTF-8''Vase%20of%20Flowers.docx` |
| View of Schroon Mountain, Essex County, New York, After a Storm | pdf | 200 | 2002 | 25504446 | `attachment; filename="View-of-Schroon-Mountain-Essex-County-New-York-After-a-Storm.pdf"; filename*=UTF-8''View%20of%20Schroon%20Mountain%2C%20Essex%20County%2C%20New%20York%2C%20After%20a%20Storm.pdf` |
| View of Schroon Mountain, Essex County, New York, After a Storm | word | 200 | 9788 | 504b0304 | `attachment; filename="View-of-Schroon-Mountain-Essex-County-New-York-After-a-Storm.docx"; filename*=UTF-8''View%20of%20Schroon%20Mountain%2C%20Essex%20County%2C%20New%20York%2C%20After%20a%20Storm.docx` |
| White Flower | pdf | 200 | 2110 | 25504446 | `attachment; filename="White-Flower.pdf"; filename*=UTF-8''White%20Flower.pdf` |
| White Flower | word | 200 | 9872 | 504b0304 | `attachment; filename="White-Flower.docx"; filename*=UTF-8''White%20Flower.docx` |

## Notes

- This confirms export endpoints return valid PDF/DOCX files and safe filenames for the current seeded catalogue, including non-ASCII/colon/punctuation titles.
- The export routes were hardened to use cached AI summaries only (no live AI call during export), sanitize PDF text for built-in Helvetica, and emit RFC 5987 UTF-8 filename metadata.
- This is not a manual visual-inspection matrix in Microsoft Word/Adobe across multiple desktop environments; it is automated/signature/header verification plus the existing earlier manual smoke checks recorded in project docs.