// CardSnap Server
const express = require('express');
const Anthropic = require('@anthropic-ai/sdk');
const ExcelJS = require('exceljs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize Anthropic client
const anthropic = new Anthropic({
    apiKey: process.env.ANTHROPIC_API_KEY
});

// Middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// API: Scan business card
app.post('/api/scan', async (req, res) => {
    try {
        const { image } = req.body;
        
        if (!image) {
            return res.status(400).json({ error: 'No image provided' });
        }
        
        // Extract base64 data (remove data URL prefix)
        const base64Data = image.replace(/^data:image\/\w+;base64,/, '');
        const mediaType = image.match(/^data:(image\/\w+);/)?.[1] || 'image/jpeg';
        
        // Call Claude API for OCR
        const response = await anthropic.messages.create({
            model: 'claude-sonnet-4-20250514',
            max_tokens: 1024,
            messages: [
                {
                    role: 'user',
                    content: [
                        {
                            type: 'image',
                            source: {
                                type: 'base64',
                                media_type: mediaType,
                                data: base64Data
                            }
                        },
                        {
                            type: 'text',
                            text: `Extract contact information from this business card image. Return ONLY a valid JSON object with these fields (use empty string if not found):
{
    "name": "Full Name",
    "company": "Company Name",
    "title": "Job Title",
    "phone": "Phone Number",
    "mobile": "Mobile/Cell Number",
    "email": "Email Address",
    "website": "Website URL",
    "address": "Full Address",
    "notes": "Any other relevant info like license numbers, fax, etc."
}

Important: Return ONLY the JSON object, no other text.`
                        }
                    ]
                }
            ]
        });
        
        // Parse response
        let cardData;
        try {
            const text = response.content[0].text.trim();
            // Try to extract JSON from response
            const jsonMatch = text.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                cardData = JSON.parse(jsonMatch[0]);
            } else {
                throw new Error('No JSON found');
            }
        } catch (parseError) {
            console.error('Parse error:', parseError);
            cardData = {
                name: '',
                company: '',
                title: '',
                phone: '',
                mobile: '',
                email: '',
                website: '',
                address: '',
                notes: 'OCR parsing failed - please edit manually'
            };
        }
        
        res.json(cardData);
        
    } catch (error) {
        console.error('Scan error:', error);
        res.status(500).json({ error: 'Failed to scan card' });
    }
});

// API: Export to Excel with thumbnails
app.post('/api/export-excel', async (req, res) => {
    try {
        const { cards } = req.body;
        
        if (!cards || !Array.isArray(cards)) {
            return res.status(400).json({ error: 'No cards provided' });
        }
        
        // Create workbook
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'CardSnap';
        workbook.created = new Date();
        
        const sheet = workbook.addWorksheet('Business Cards');
        
        // Headers
        const headers = ['#', 'Thumbnail', 'Name', 'Company', 'Title', 'Phone', 'Mobile', 'Email', 'Website', 'Address', 'Notes'];
        sheet.addRow(headers);
        
        // Style header row
        const headerRow = sheet.getRow(1);
        headerRow.height = 25;
        headerRow.eachCell((cell) => {
            cell.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'FF0D9488' }
            };
            cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
            cell.alignment = { horizontal: 'center', vertical: 'middle' };
            cell.border = {
                top: { style: 'thin' },
                left: { style: 'thin' },
                bottom: { style: 'thin' },
                right: { style: 'thin' }
            };
        });
        
        // Column widths
        sheet.columns = [
            { width: 5 },   // #
            { width: 20 },  // Thumbnail
            { width: 25 },  // Name
            { width: 30 },  // Company
            { width: 30 },  // Title
            { width: 18 },  // Phone
            { width: 18 },  // Mobile
            { width: 30 },  // Email
            { width: 25 },  // Website
            { width: 40 },  // Address
            { width: 30 }   // Notes
        ];
        
        // Add data rows
        for (let i = 0; i < cards.length; i++) {
            const card = cards[i];
            const rowNum = i + 2;
            
            const row = sheet.addRow([
                i + 1,
                '', // Thumbnail placeholder
                card.name || '',
                card.company || '',
                card.title || '',
                card.phone || '',
                card.mobile || '',
                card.email || '',
                card.website || '',
                card.address || '',
                card.notes || ''
            ]);
            
            row.height = 75;
            row.eachCell((cell) => {
                cell.alignment = { vertical: 'middle', wrapText: true };
                cell.border = {
                    top: { style: 'thin' },
                    left: { style: 'thin' },
                    bottom: { style: 'thin' },
                    right: { style: 'thin' }
                };
            });
            
            // Add thumbnail image
            if (card.thumbnail) {
                try {
                    const base64Data = card.thumbnail.replace(/^data:image\/\w+;base64,/, '');
                    const imageId = workbook.addImage({
                        base64: base64Data,
                        extension: 'jpeg'
                    });
                    
                    sheet.addImage(imageId, {
                        tl: { col: 1.1, row: rowNum - 0.9 },
                        ext: { width: 120, height: 70 }
                    });
                } catch (imgError) {
                    console.error('Image error:', imgError);
                }
            }
        }
        
        // Freeze header row
        sheet.views = [{ state: 'frozen', ySplit: 1 }];
        
        // Generate buffer
        const buffer = await workbook.xlsx.writeBuffer();
        
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=business_cards.xlsx');
        res.send(buffer);
        
    } catch (error) {
        console.error('Excel export error:', error);
        res.status(500).json({ error: 'Failed to export Excel' });
    }
});

// Serve app for all other routes (SPA)
app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`CardSnap running at http://localhost:${PORT}`);
});
