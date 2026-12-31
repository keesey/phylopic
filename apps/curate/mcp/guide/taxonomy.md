# Revising the taxonomy

PhyloPic has one tree. Each node has one parent, a canonical name, and any number of other names and external links. The tree should follow current evidence about phylogeny while remaining useful for finding images. Every revision needs a reason and at least one source.

Changes here affect every descendant and every image of them. Propose the smallest change that fixes the problem, and list what it will move.

## Nomenclature

Which code applies depends on the organism:

| Organisms                | Code                                                       |
| ------------------------ | ---------------------------------------------------------- |
| Animals                  | ICZN                                                       |
| Algae, fungi, and plants | ICNafp, and ICNCP for cultivated plants                    |
| Bacteria and archaea     | ICNP                                                       |
| Viruses                  | ICVCN                                                      |
| Clades of any kind       | PhyloCode (ICPN), if the name was established or converted |

- The oldest available name usually has priority, but codes protect some later names. Follow current usage in specialist literature instead of applying priority yourself.
- The same name may be used under different codes for unrelated taxa. Distinguish them by authorship.
- In zoology, parentheses around the author mean that the species was first placed in another genus. Do not add or remove them without checking the original combination.

### Definitions

A name can refer to different clades in different works. Before moving anything, find out which is meant:

- A **crown** clade is the last common ancestor of living members, with all its descendants.
- A **total** clade is everything closer to that crown than to any other living group. PhyloPic names these with `pan-`, as in `pan-Canidae`.
- Many ranked names have no phylogenetic definition, only a type. Say how the source uses the name.

If a fossil falls outside a crown clade, it may belong in the total clade instead.

### Ranks

Ranks are not stored as such and do not determine placement. Do not add a node only to fill a rank, and do not remove one only because it has no rank.

- **Variants** (breeds, cultivars, color forms): a child of the species or subspecies, named by its common name, in the plural for breeds: `Tibetan terriers`.
- **Subspecies:** a child of its species. Create one only if the image is identified to it and it is currently recognized. The one with the same name as the species, such as `Canis familiaris familiaris`, is a separate node.
- **Species:** follow the current specialist checklist for the group.
- **Hybrids:** a node has one parent, so place a hybrid under the smallest clade that contains both parent species. Some existing ones are under the parent species that was considered primary. Suggest moving one if you come across it.
- **Species groups and complexes:** acceptable if named in the literature. Prefer clades to groups based only on similarity.
- **Genera:** changing a genus changes the canonical name of its species. Keep the old combination as a synonym.
- **Subgenera:** written as `Canis (Canis)`. These and other clades within a genus are useful where the genus is large.
- **Families, and tribes, subfamilies, and superfamilies:** in zoology these share a type genus and a standard ending. A change in ending may be only a change of rank, not a different clade.
- **Above families:** names vary the most here. Match by content, not by name.

## Hierarchy

- **No cycles.** A node cannot be its own ancestor. The API refuses this, but check long moves by reading the lineage of the new parent.
- **Descendants move along with a node.** Read its children first, and make sure that each still belongs.
- **Misplaced images.** Moving a node may take an image's general node out of its lineage. The API refuses this and lists the images. Propose new general nodes for them.
- **Unresolved relationships.** Leave these as several children of one node. Do not resolve them from a weakly supported tree.

### Informal "core" groups

When some members of a traditional group fall far from the rest, or are uncertain, the well-supported majority may be given an informal node, such as `core Mustelidae`. Create one only if a published tree supports that clade, and if it would help to place images. Prefer a formal name if one exists for the same content.

## Weighing sources

In order of importance:

1. **Sampling of the taxa in question.** A study of the group itself outweighs a large tree that includes a few of its members.
2. **Kinds of evidence.** For living taxa, prefer studies of many genes or genomes, and those that combine molecular and morphological data. For extinct taxa, prefer those that include both living and extinct relatives.
3. **Size and support.** More taxa and characters are better, but only with strong support for the relationship in question.
4. **Recency.** Prefer newer studies if otherwise comparable. Being new is not enough to overturn several that agree.
5. **Agreement.** Independent studies that agree are stronger than any one.

Cite the publication itself, with a DOI if there is one. A database or encyclopedia is a way to find sources, not a reason by itself to move a node. Do not cite a work that you have not opened. Preprints may be cited as such, but warn the curator if a change depends on one.

**Leave it to the curator**, without a recommendation, if recent studies disagree, or if a change would move a large or well-known group.

## Synonymizing (merging)

Merge two nodes only if they are the same taxon under different names.

1. Confirm it with a source. Databases treat many names as synonyms for convenience.
2. Compare their parents, children, links, and images.
3. Choose which to keep. It should be the one with the currently accepted name and the better placement. The other's names, children, links, and images move to it, and its UUID continues to lead there.
4. Do not merge taxa of different kinds, such as a genus and its only species. Those are separate nodes, even if they have the same content at present.

## Splitting

Split a node if it combines taxa that should be separate, such as homonyms, or a species since divided in two.

1. List which names, links, children, and images belong to the new node, and why.
2. Look at each image. Images of a species that was divided often cannot be assigned from the outline. Use the location or notes from the contributor if there are any, and otherwise leave the image where it is and say so.
3. The new node starts with the same parent. Propose another if needed.

## Report

```
Change: <what, with names and UUIDs>
Why: <one or two sentences>
Moves: <number of children and images affected, and any new general nodes>
Sources: <citations with DOIs, and what each supports>
Against it: <evidence or usage to the contrary>
Unsure about: <anything the curator should check>
```
