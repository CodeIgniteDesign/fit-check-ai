
export default async function handler(req, res) {
    if (req.method !== "POST") {
        return res.status(405).json({
            error: "Method not allowed"
        });
    }

    try {
        const { contents, model, quality } = req.body;

        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            return res.status(500).json({
                error: "Gemini API key is missing"
            });
        }

        const activeModel = model || "gemini-3.1-flash-image";

        const generationConfig = {
            responseModalities: ["TEXT", "IMAGE"]
        };

        if (quality === "2K") {
            generationConfig.imageConfig = {
                imageSize: "2K"
            };
        }

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${activeModel}:generateContent?key=${encodeURIComponent(apiKey)}`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    contents,
                    generationConfig
                })
            }
        );

        const data = await response.json();

        return res.status(response.status).json(data);

    } catch (error) {
        return res.status(500).json({
            error: error.message
        });
    }
}
