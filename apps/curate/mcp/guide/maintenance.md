# Maintaining images and links

## Unlisting an image

An unlisted image does not appear in lists, but its page and any links to it keep working. Propose this for an image that should no longer be offered but may be in use, such as one that is badly inaccurate or superseded.

**Check whether it is sponsored first** (`sponsor` in `get_image`). In general, do not propose unlisting a sponsored image, even if there is a better one, and never without a replacement for the sponsor. If there seems to be a strong reason to, tell the curator who the sponsor is and let them decide. The same goes for deleting.

Deleting removes an image from the site, which breaks links and citations. Propose it only for something that should never have been published, such as one without permission. If anyone has asked for removal, or there is a legal question, tell the curator at once and do not recommend an answer. An AI-generated image should never have been accepted: report any evidence of one.

## Reassigning an image

If an image shows a different taxon than its specific node:

1. `view_silhouette` and `compare_silhouettes`, with images of both taxa.
2. State the evidence. The contributor's own identification counts for a lot. If you disagree with it, suggest that the curator ask them first.
3. Choose the new specific and general nodes. Read the `nodes` guide. The old general node is cleared, so always propose one, or say why there should be none.

If several images have the same problem, the node itself may need splitting. Read the `taxonomy` guide.

## Reassigning an external link

An external taxon links to only one node. A wrong link misleads both searches and imports.

1. `get_external_lineage` to confirm which taxon the identifier refers to. Look at its group and ancestors, not only its name.
2. Compare them with those of the node. Homonyms are the most common cause of wrong links.
3. Propose the right node. If there is none, propose removing the link.

A synonym's identifier may link to the node for the accepted taxon. That is not an error, unless the identifier is for a subspecies, the node is its species, and the species has other subspecies. PhyloPic does not treat those as synonyms, even if the database does. Propose linking it to the node for the subspecies, or removing the link if there is none.

A link from a higher-ranked taxon, such as a monotypic genus, to the node for its only species is not an error either. See _Ranked taxa with the same content_ in the `taxonomy` guide.

## Editing an image's details

- **Attribution:** correct it at the author's request or from clear evidence. Keep credit for sources.
- **License:** leave every change to the curator. Licenses that have been granted cannot be withdrawn from people already relying on them, and only the author can grant another.
- **Sponsor:** leave as it is, unless the curator asks.

## Replacing a file

This keeps the image's address and details, so it suits a corrected version of the same picture. It does not suit a different picture. Compare the two first. The author should be the same, or have agreed. This cannot be undone automatically.
